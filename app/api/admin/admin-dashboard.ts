import { NextRequest } from 'next/server'
import {
  requireAdmin,
  json,
  payloadText,
  storedStudentType,
  recordText,
  recordNumber,
  firstByKey,
  countExact,
  isOptionalSchemaError,
  formatAmount,
  isPaymentOrderStatus,
  listAuthUsers,
  normalizeEmail,
  type ProfileRow,
  type CoachStudentRow,
  type SignupLeadRow,
  type CourseAttendanceRow,
  type CourseAttendanceDeductionRow,
  type CourseSessionCancellationRow,
  type CourseAttendanceResolutionRow,
  type ShopOrderRow,
  type ShopOrderItemRow,
  type PaymentAccountRow,
  type CoachAccountAllowlistRow,
  type CourseSeasonSyncSourceRow,
} from '@/app/api/admin/admin-shared'
import { isActiveEnrollment, SEAT_HOLDING_STATUSES, courseSeatAvailability } from '@/lib/course-capacity'
import { readAllRowsResult } from '@/lib/supabase-pagination'
import { registrationChannelFromStored, registrationChannelLabel } from '@/lib/registration-channel'
import { supabaseAdmin } from '@/lib/supabase-server'
import { shopProductFromRow, type ShopProductRow } from '@/lib/shop-products'
import { shopInvoiceDisplay, shopInvoiceDetails } from '@/lib/shop-invoice'
import { formatSelectedSpecifications } from '@/lib/product-specifications'
import { allCourses } from '@/lib/goodluck-data'
import { coachPublicProfilesFromRows, getDefaultCourseCoachKeys, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import { applyCourseSeasonToContent } from '@/lib/course-seasons'
import { getCourseSeasons } from '@/lib/course-seasons-server'
import { applyCourseOverrides } from '@/lib/managed-courses'
import {
  defaultSiteContent,
  siteContentFromRows,
} from '@/lib/site-content'

export async function getAdminOverview(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const [
      studentCount,
      coursePendingCount,
      courseApprovedCount,
      shopPendingCount,
      shopApprovedCount,
      productCount,
      lowStockCount,
      recentFeedbackCount,
      paymentAccountCount,
      coachCount,
      leadsResult,
      courseSeasons,
    ] = await Promise.all([
      countExact(supabaseAdmin!.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student')),
      countExact(supabaseAdmin!.from('signup_leads').select('id', { count: 'exact', head: true }).eq('source', 'course_payment').eq('status', 'pending_review')),
      countExact(supabaseAdmin!.from('signup_leads').select('id', { count: 'exact', head: true }).eq('source', 'course_payment').eq('status', 'approved')),
      countExact(supabaseAdmin!.from('shop_orders').select('id', { count: 'exact', head: true }).eq('status', 'pending_review'), true),
      countExact(supabaseAdmin!.from('shop_orders').select('id', { count: 'exact', head: true }).eq('status', 'approved'), true),
      countExact(supabaseAdmin!.from('shop_products').select('id', { count: 'exact', head: true }).is('deleted_at', null), true),
      countExact(supabaseAdmin!.from('shop_products').select('id', { count: 'exact', head: true }).is('deleted_at', null).or('is_preorder.eq.false,is_preorder.is.null').lte('stock_quantity', 3), true),
      countExact(supabaseAdmin!.from('training_feedback').select('id', { count: 'exact', head: true }).gte('created_at', sevenDaysAgo)),
      countExact(supabaseAdmin!.from('shop_payment_accounts').select('id', { count: 'exact', head: true }).eq('active', true), true),
      countExact(supabaseAdmin!.from('coach_account_allowlist').select('id', { count: 'exact', head: true }).eq('status', 'enabled'), true),
      readAllRowsResult((from, to) => supabaseAdmin!.from('signup_leads')
        .select('id, name, email, preferred_course, course_slug, season_id, status, registration_status, registration_identity, payment_submitted_at, created_at, payload')
        .eq('source', 'course_payment')
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to)),
      getCourseSeasons(),
    ])
    if (leadsResult.error) return json({ error: leadsResult.error.message }, { status: 500 })

    const coursePaymentOrders = ((leadsResult.data ?? []) as Array<Pick<SignupLeadRow, 'id' | 'name' | 'email' | 'preferred_course' | 'course_slug' | 'season_id' | 'status' | 'registration_status' | 'registration_identity' | 'payment_submitted_at' | 'created_at' | 'payload'>>)
      .sort((left, right) => String(right.payment_submitted_at || right.created_at).localeCompare(String(left.payment_submitted_at || left.created_at)))
    const courseCapacity = courseSeasons.flatMap((season) =>
      applyCourseOverrides(season.courseOverrides, { includeInactive: true, onlyConfigured: true }).map((course) => {
        const courseOrders = coursePaymentOrders.filter((order) => order.course_slug === course.slug && order.season_id === season.id)
        const paidCount = courseOrders.filter((order) => isActiveEnrollment(order) && order.status === 'approved').length
        const capacity = season.courseCapacities[course.slug] ?? 40
        return {
          slug: course.slug,
          name: course.name,
          seasonId: season.id,
          seasonName: season.name,
          capacity,
          paidCount,
          pendingTransferCount: courseOrders.filter((order) => isActiveEnrollment(order) && order.status === 'pending_transfer').length,
          pendingReviewCount: courseOrders.filter((order) => isActiveEnrollment(order) && order.status === 'pending_review').length,
          ...courseSeatAvailability(capacity, courseOrders.filter((order) => isActiveEnrollment(order) && (SEAT_HOLDING_STATUSES as readonly string[]).includes(order.status)).length),
        }
      }),
    )
    const orders = coursePaymentOrders.map((order) => ({
      id: order.id,
      orderKind: 'course' as const,
      orderNumber: '',
      studentName: order.name,
      email: order.email,
      courseName: courseSeasons.find((season) => season.id === order.season_id)?.courseOverrides[order.course_slug || '']?.name || order.preferred_course,
      courseSlug: order.course_slug || '',
      seasonId: order.season_id || '',
      seasonName: courseSeasons.find((season) => season.id === order.season_id)?.name || '',
      amountText: '',
      transferLastFive: '',
      status: isPaymentOrderStatus(order.status) ? order.status : 'pending_review' as const,
      submittedAt: order.payment_submitted_at || order.created_at,
      notes: '',
      reviewNote: null,
      paymentReference: '',
      paymentChannelLabel: '',
      assignedAccount: '',
      inventoryReserved: false,
      items: [] as string[],
      registrationDetails: [] as Array<{ label: string; value: string }>,
      registrationChannel: registrationChannelFromStored(order),
      studentType: storedStudentType(order),
      attendanceAnomalies: [] as AdminOrderAnomaly[],
      openAttendanceAnomalyCount: 0,
    }))

    return json({
      admin: auth.adminProfile,
      overview: {
        studentCount,
        coachCount,
        pendingOrderCount: coursePendingCount + shopPendingCount,
        approvedOrderCount: courseApprovedCount + shopApprovedCount,
        unopenedPlanCount: 0,
        recentFeedbackCount,
        productCount,
        lowStockCount,
        paymentAccountCount,
        openAttendanceAnomalyCount: 0,
      },
      students: [],
      coaches: [],
      orders,
      courseCapacity,
      products: [],
      paymentAccounts: [],
      courseSeasons: courseSeasons.map((season) => ({
        ...season,
        courseOverrides: {},
        courseBillingConfigs: {},
        courseOfferingIds: {},
      })),
      seasonSyncSources: [],
      courses: [],
      coachOptions: [],
      coachAccounts: [],
      coachPublicProfiles: [],
      details: 'pending',
    })
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : '讀取管理員後台失敗。' }, { status: 500 })
  }
}

export type AdminOrderAnomaly = {
  attendanceId: string
  sessionDate: string
  billingStartSessionDate: string
  status: 'open' | 'resolved'
  outcome: '' | 'supplement_paid' | 'waived'
  resolutionNote: string
  resolvedAt: string | null
  markedAt: string
}

export async function getAdminDashboard(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (auth.error) return auth.error

  const [
    profilesResult,
    bindingsResult,
    ordersResult,
    plansResult,
    feedbackResult,
    shopProductsResult,
    shopOrdersResult,
    shopOrderItemsResult,
    paymentAccountsResult,
    siteContentResult,
    coachAccountsResult,
    coachPublicProfilesResult,
    courseAttendanceResult,
    attendanceResolutionsResult,
    attendanceDeductionsResult,
    sessionCancellationsResult,
    seasonSyncSourcesResult,
  ] = await Promise.all([
    readAllRowsResult((from,to) => supabaseAdmin!.from('profiles')
      .select('id, role, name, email, program, goal, pb, created_at').order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('formal_coach_students')
      .select('id, coach_id, student_id, active, created_at').eq('active',true).order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('signup_leads').select('*').order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('training_plans').select('student_id, created_at').order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('training_feedback').select('student_id, created_at').order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('shop_products')
      .select('id, name, category, price, price_label, image, video, rating, reviews, tags, summary, description, gallery, highlights, specifications, usage_notes, external_url, variants, sizes, stock_quantity, stock_by_size, is_preorder, active')
      .is('deleted_at',null).order('category').order('name').order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('shop_orders')
      .select('id, order_number, customer_name, contact, email, fulfillment_note, item_count, status, transfer_last_five, payment_submitted_at, reviewed_at, review_note, subtotal, total_amount, payment_reference, payment_account_id, payment_account_label, inventory_reserved, invoice_delivery, invoice_detail, tax_invoice_info, created_at')
      .order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('shop_order_items').select('order_id, product_id, name, quantity, price, variant_id, size, selected_specifications').order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('shop_payment_accounts').select('id, label, account_name, bank_name, bank_code, account_number, active, weight, last_assigned_at, created_at, updated_at').order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('site_content').select('key, value')
      .in('key', ['hero_slides', 'home_activities', 'seasonal_update', 'course_overrides', 'brand_content', 'home_content', 'about_content', 'courses_page_content', 'testimonials_content', 'team_content', 'achievements_content', 'anniversary_content', 'page_media']).order('key').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('coach_account_allowlist').select('id, coach_key, email, status, profile_id, created_at, updated_at, enabled_at, disabled_at').order('created_at',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('coach_public_profiles').select('*').order('coach_key').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('course_attendance_records').select('id, enrollment_id, course_season_course_id, session_date, status, note, marked_at').order('session_date',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('course_attendance_resolutions').select('attendance_id, enrollment_id, outcome, note, resolved_at').order('resolved_at',{ascending:false}).order('attendance_id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('course_attendance_deductions').select('enrollment_id, session_date, deducted_by, deducted_at').order('session_date',{ascending:false}).order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('course_session_cancellations').select('course_season_course_id, session_date').order('id').range(from,to)),
    readAllRowsResult((from,to) => supabaseAdmin!.from('course_season_sync_sources').select('id, season_id, provider, external_id, source_url, active, last_synced_at, last_result, last_error, updated_at').order('updated_at',{ascending:false}).order('id').range(from,to)),
  ])

  const firstError = [
    profilesResult.error,
    bindingsResult.error,
    ordersResult.error,
    plansResult.error,
    feedbackResult.error,
    isOptionalSchemaError(shopProductsResult.error) ? null : shopProductsResult.error,
    isOptionalSchemaError(shopOrdersResult.error) ? null : shopOrdersResult.error,
    isOptionalSchemaError(shopOrderItemsResult.error) ? null : shopOrderItemsResult.error,
    isOptionalSchemaError(paymentAccountsResult.error) ? null : paymentAccountsResult.error,
    isOptionalSchemaError(siteContentResult.error) ? null : siteContentResult.error,
    isOptionalSchemaError(coachAccountsResult.error) ? null : coachAccountsResult.error,
    coachPublicProfilesResult.error,
    courseAttendanceResult.error,
    attendanceResolutionsResult.error,
    attendanceDeductionsResult.error,
    sessionCancellationsResult.error,
    isOptionalSchemaError(seasonSyncSourcesResult.error) ? null : seasonSyncSourcesResult.error,
  ].find(Boolean)

  if (firstError) {
    return json({ error: firstError.message }, { status: 500 })
  }

  const profiles = (profilesResult.data ?? []) as ProfileRow[]
  const bindings = (bindingsResult.data ?? []) as CoachStudentRow[]
  const orders = (ordersResult.data ?? []) as SignupLeadRow[]
  const plans = plansResult.data ?? []
  const feedback = feedbackResult.data ?? []
  const shopProducts = shopProductsResult.error ? [] : ((shopProductsResult.data ?? []) as ShopProductRow[]).map(shopProductFromRow)
  const shopOrders = shopOrdersResult.error ? [] : (shopOrdersResult.data ?? []) as ShopOrderRow[]
  const shopOrderItems = shopOrderItemsResult.error ? [] : (shopOrderItemsResult.data ?? []) as ShopOrderItemRow[]
  const paymentAccounts = paymentAccountsResult.error ? [] : (paymentAccountsResult.data ?? []) as PaymentAccountRow[]
  const courseSeasons = await getCourseSeasons()
  const currentSeason = courseSeasons.find((season) => season.isCurrent) ?? null
  const baseSiteContent = siteContentResult.error ? defaultSiteContent : siteContentFromRows(siteContentResult.data)
  const publicCoachProfiles = coachPublicProfilesFromRows(coachPublicProfilesResult.data as CoachPublicProfileRow[] | null)
  const publicCoachRows = (coachPublicProfilesResult.data ?? []) as CoachPublicProfileRow[]
  const publicCoachRowsByKey = new Map(publicCoachRows.map((row) => [row.coach_key, row]))
  const courseAttendance = (courseAttendanceResult.data ?? []) as CourseAttendanceRow[]
  const attendanceResolutions = (attendanceResolutionsResult.data ?? []) as CourseAttendanceResolutionRow[]
  const attendanceDeductions = (attendanceDeductionsResult.data ?? []) as CourseAttendanceDeductionRow[]
  const sessionCancellations = (sessionCancellationsResult.data ?? []) as CourseSessionCancellationRow[]
  const seasonSyncSources = seasonSyncSourcesResult.error
    ? []
    : (seasonSyncSourcesResult.data ?? []) as CourseSeasonSyncSourceRow[]
  const siteContent = {
    ...applyCourseSeasonToContent(baseSiteContent, currentSeason),
    coachProfiles: publicCoachProfiles,
  }
  const managedCourses = applyCourseOverrides(siteContent.courseOverrides, { includeInactive: true, coachProfiles: publicCoachProfiles })
  const coachAccounts = coachAccountsResult.error
    ? []
    : (coachAccountsResult.data ?? []) as CoachAccountAllowlistRow[]
  const authUsersResult = await listAuthUsers()
  const authUsers = authUsersResult.users
  const authUsersAvailable = !authUsersResult.error
  const coursePaymentOrders = orders.filter((order) => order.source === 'course_payment')

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))
  const shopItemsByOrder = new Map<string, ShopOrderItemRow[]>()
  shopOrderItems.forEach((item) => {
    shopItemsByOrder.set(item.order_id, [...(shopItemsByOrder.get(item.order_id) ?? []), item])
  })
  const latestOrderByEmail = firstByKey(
    coursePaymentOrders.filter((order) => order.email).map((order) => ({
      ...order,
      email: order.email.trim().toLowerCase(),
    })),
    'email'
  )
  const latestFeedbackByStudent = firstByKey(feedback, 'student_id')
  const studentsWithPlans = new Set(plans.map((plan) => plan.student_id).filter(Boolean))
  const attendanceByEnrollment = new Map<string, CourseAttendanceRow[]>()
  courseAttendance.forEach((record) => {
    attendanceByEnrollment.set(record.enrollment_id, [...(attendanceByEnrollment.get(record.enrollment_id) ?? []), record])
  })
  const resolutionByAttendance = new Map(attendanceResolutions.map((resolution) => [resolution.attendance_id, resolution]))
  const deductionsByEnrollment = new Map<string, CourseAttendanceDeductionRow[]>()
  attendanceDeductions.forEach((record) => {
    deductionsByEnrollment.set(record.enrollment_id, [...(deductionsByEnrollment.get(record.enrollment_id) ?? []), record])
  })
  const cancelledSessions = new Set(sessionCancellations.map((record) => `${record.course_season_course_id}:${record.session_date}`))

  const bindingsByStudent = new Map<string, CoachStudentRow[]>()
  const bindingsByCoach = new Map<string, CoachStudentRow[]>()
  bindings.forEach((binding) => {
    bindingsByStudent.set(binding.student_id, [...(bindingsByStudent.get(binding.student_id) ?? []), binding])
    bindingsByCoach.set(binding.coach_id, [...(bindingsByCoach.get(binding.coach_id) ?? []), binding])
  })

  const studentProfiles = profiles.filter((profile) => profile.role === 'student')
  const coachProfiles = profiles.filter((profile) => profile.role === 'coach' || profile.role === 'admin')

  const students = studentProfiles.map((student) => {
    const normalizedEmail = student.email.trim().toLowerCase()
    const latestOrder = latestOrderByEmail.get(normalizedEmail)
    const studentBindings = bindingsByStudent.get(student.id) ?? []
    const boundCoaches = studentBindings
      .map((binding) => profilesById.get(binding.coach_id))
      .filter(Boolean) as ProfileRow[]

    return {
      id: student.id,
      name: student.name || student.email || '未填寫姓名',
      email: student.email,
      program: student.program || latestOrder?.preferred_course || '',
      paymentStatus: latestOrder?.status ?? '暫無訂單',
      paymentCourse: latestOrder?.preferred_course ?? '',
      planEnabled: studentsWithPlans.has(student.id) || latestOrder?.status === 'approved',
      lastFeedbackAt: latestFeedbackByStudent.get(student.id)?.created_at ?? null,
      createdAt: student.created_at,
      bindings: studentBindings.map((binding) => ({
        id: binding.id,
        coachId: binding.coach_id,
        coachName: profilesById.get(binding.coach_id)?.name || profilesById.get(binding.coach_id)?.email || '未知教練',
        coachEmail: profilesById.get(binding.coach_id)?.email || '',
      })),
      boundCoachNames: boundCoaches.map((coach) => coach.name || coach.email).join('、'),
    }
  })

  const coaches = coachProfiles.map((coach) => {
    const coachBindings = bindingsByCoach.get(coach.id) ?? []
    const publicProfileRow = publicCoachRows.find((row) => row.owner_profile_id === coach.id)
    const assignedCourses = publicProfileRow
      ? managedCourses.filter((course) => {
          const coachKeys = siteContent.courseOverrides[course.slug]?.coachKeys
            ?? getDefaultCourseCoachKeys(course.slug)
          return coachKeys.includes(publicProfileRow.coach_key)
        })
      : []

    return {
      id: coach.id,
      name: coach.name || coach.email || '未填寫姓名',
      email: coach.email,
      role: coach.role,
      coachEnabled: coach.role === 'coach' || coach.role === 'admin',
      boundStudentCount: coachBindings.length,
      courses: assignedCourses.map((course) => course.name).join('、'),
      publicCoachKey: publicProfileRow?.coach_key ?? '',
      publicProfileName: publicProfileRow ? publicCoachProfiles[publicProfileRow.coach_key]?.displayName ?? publicProfileRow.display_name ?? '' : '',
      createdAt: coach.created_at,
    }
  })

  const authUsersByEmail = new Map(
    authUsers
      .map((authUser) => [normalizeEmail(authUser.email), authUser] as const)
      .filter(([email]) => Boolean(email)),
  )
  const profilesByEmail = new Map(
    profiles
      .map((profile) => [normalizeEmail(profile.email), profile] as const)
      .filter(([email]) => Boolean(email)),
  )
  const coachAccountRoster = coachAccounts.map((account) => {
    const publicProfile = publicCoachRowsByKey.get(account.coach_key)
    const profile = account.profile_id
      ? profilesById.get(account.profile_id) ?? profilesByEmail.get(account.email)
      : profilesByEmail.get(account.email)
    const authUser = authUsersByEmail.get(account.email)
    const linkedProfileId = publicProfile?.owner_profile_id ?? account.profile_id ?? profile?.id ?? null
    const linkedProfile = linkedProfileId ? profilesById.get(linkedProfileId) ?? profile : profile
    const active = account.status !== 'disabled' && (linkedProfile?.role === 'coach' || linkedProfile?.role === 'admin')
    const publicProfileData = publicProfile
      ? publicCoachProfiles[publicProfile.coach_key]
      : null
    const assignedCourses = publicProfile
      ? managedCourses.filter((course) => {
          const coachKeys = siteContent.courseOverrides[course.slug]?.coachKeys
            ?? getDefaultCourseCoachKeys(course.slug)
          return coachKeys.includes(publicProfile.coach_key)
        })
      : []
    return {
      id: account.id,
      coachKey: account.coach_key,
      name: linkedProfile?.name || publicProfileData?.displayName || account.email,
      email: account.email,
      profileId: linkedProfileId,
      role: linkedProfile?.role ?? null,
      status: account.status === 'disabled' ? 'disabled' as const : active ? 'enabled' as const : 'pending' as const,
      registered: authUsersAvailable ? Boolean(authUser) : null,
      emailConfirmed: authUsersAvailable ? Boolean(authUser?.email_confirmed_at) : null,
      boundStudentCount: linkedProfileId ? (bindingsByCoach.get(linkedProfileId) ?? []).length : 0,
      courses: assignedCourses.map((course) => course.name).join('、'),
      publicProfileName: publicProfileData?.displayName || publicProfile?.display_name || account.coach_key,
      publicCoachKey: publicProfile?.coach_key ?? account.coach_key,
      createdAt: account.created_at,
      updatedAt: account.updated_at,
      enabledAt: account.enabled_at,
      disabledAt: account.disabled_at,
    }
  })
  const allowlistedCoachKeys = new Set(coachAccounts.map((account) => account.coach_key))
  const legacyCoachAccounts = coaches
    .filter((coach) => ![...allowlistedCoachKeys].some((coachKey) => publicCoachRowsByKey.get(coachKey)?.owner_profile_id === coach.id))
    .map((coach) => ({
      id: `legacy:${coach.id}`,
      coachKey: coach.publicCoachKey,
      name: coach.name,
      email: coach.email,
      profileId: coach.id,
      role: coach.role,
      status: 'enabled' as const,
      registered: true,
      emailConfirmed: true,
      boundStudentCount: coach.boundStudentCount,
      courses: coach.courses,
      publicProfileName: coach.publicProfileName,
      publicCoachKey: coach.publicCoachKey,
      createdAt: coach.createdAt,
      updatedAt: coach.createdAt,
      enabledAt: coach.createdAt,
      disabledAt: null,
    }))
  const allCoachAccounts = [...coachAccountRoster, ...legacyCoachAccounts]

  const courseDashboardOrders = coursePaymentOrders.map((order) => {
    const studentType = order.registration_identity || payloadText(order.payload, 'studentType')
    const enrollmentTiming = order.enrollment_timing || payloadText(order.payload, 'enrollmentTiming')
    const pricing = order.pricing_snapshot && Object.keys(order.pricing_snapshot).length > 0
      ? order.pricing_snapshot
      : order.payload?.pricing && typeof order.payload.pricing === 'object'
        ? order.payload.pricing as Record<string, unknown>
        : null
    const chargedSessionCount = recordNumber(pricing, 'chargedSessionCount')
    const unitRate = recordNumber(pricing, 'unitRate')
    const chargedSessionDates = Array.isArray(pricing?.chargedSessionDates)
      ? pricing.chargedSessionDates.filter((date): date is string => typeof date === 'string')
      : []
    const referrerStatus = recordText(pricing, 'referrerStatus')
    const billingStartSessionDate = order.billing_start_session_date || recordText(pricing, 'billingStartSessionDate')
    const billingStartSessionNumber = recordNumber(pricing, 'billingStartSessionNumber')
    const priorAttendanceClaimed = order.prior_attendance_claimed || pricing?.priorAttendanceClaimed === true
    const attendanceVerificationStatus = order.attendance_verification_status || recordText(pricing, 'attendanceVerificationStatus')
    const attendanceAnomalies = billingStartSessionDate
      ? (attendanceByEnrollment.get(order.id) ?? [])
          .filter((record) => record.status === 'present' && record.session_date < billingStartSessionDate)
          .filter((record) => !cancelledSessions.has(`${record.course_season_course_id}:${record.session_date}`))
          .map((record) => {
            const resolution = resolutionByAttendance.get(record.id)
            return {
              attendanceId: record.id,
              sessionDate: record.session_date,
              billingStartSessionDate,
              status: resolution ? 'resolved' as const : 'open' as const,
              outcome: resolution?.outcome ?? '',
              resolutionNote: resolution?.note ?? '',
              resolvedAt: resolution?.resolved_at ?? null,
              markedAt: record.marked_at,
            }
          })
      : []
    const emergencyContactName = payloadText(order.payload, 'emergencyContactName')
    const emergencyContactPhone = payloadText(order.payload, 'emergencyContactPhone')
    const agreements = order.payload?.agreements && typeof order.payload.agreements === 'object'
      ? order.payload.agreements as Record<string, unknown> : {}
    const consentText = (key: string) => agreements[key] === true ? '已同意' : agreements[key] === false ? '未同意' : ''
    const deductedSessions = (deductionsByEnrollment.get(order.id) ?? []).map((record) => {
      const coach = profilesById.get(record.deducted_by)
      const coachName = coach?.name || coach?.email || '教練'
      const sessionDate = record.session_date.replace(/^\d{4}-/, '').replace('-', '/')
      const deductedAt = new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Taipei' }).format(new Date(record.deducted_at))
      return `${sessionDate}（${coachName}，${deductedAt}）`
    })
    const registrationDetails = [
      { label: '學員身分', value: studentType === 'returning' ? '舊生' : studentType === 'new' ? '新生' : '' },
      { label: '報名時點', value: enrollmentTiming === 'late' ? '插班報名' : enrollmentTiming === 'regular' ? '本期正常報名' : '' },
      { label: '計費起始課次', value: billingStartSessionDate ? `${billingStartSessionNumber ? `第 ${billingStartSessionNumber} 堂｜` : ''}${billingStartSessionDate}` : '' },
      { label: '最近一堂到課申報', value: priorAttendanceClaimed ? (attendanceVerificationStatus === 'verified' ? '教練點名已確認到課' : attendanceVerificationStatus === 'rejected' ? '教練點名未到，需人工處理' : '待教練完成該堂點名') : '' },
      { label: '計價方式', value: chargedSessionCount ? (unitRate ? `${chargedSessionCount} 堂 × NT$${unitRate}` : `完整 ${chargedSessionCount} 堂`) : '' },
      { label: '收費課次', value: chargedSessionDates.map((date) => date.replace(/^\d{4}-/, '').replace('-', '/')).join('、') },
      { label: '已扣除課次', value: deductedSessions.join('、') },
      { label: '推薦資格', value: referrerStatus === 'verified' ? '已核對' : referrerStatus === 'not_verified' ? '未通過核對' : '' },
      { label: '報價鎖定至', value: order.price_locked_until ? new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Taipei' }).format(new Date(order.price_locked_until)) : '' },
      { label: '手機電話', value: order.phone || '' },
      { label: 'LINE ID', value: payloadText(order.payload, 'lineId') },
      { label: '緊急聯絡人', value: [emergencyContactName, emergencyContactPhone].filter(Boolean).join('｜') },
      { label: '緊急聯絡人姓名', value: emergencyContactName },
      { label: '緊急聯絡人電話', value: emergencyContactPhone },
      { label: '報名渠道', value: registrationChannelLabel(registrationChannelFromStored(order)) },
      { label: '推薦教練', value: payloadText(order.payload, 'registrationChannelCoachName') },
      { label: '推薦人', value: payloadText(order.payload, 'referrer') },
      { label: '近期挑戰', value: payloadText(order.payload, 'recentChallenge') },
      { label: '近期目標', value: payloadText(order.payload, 'recentGoal') || order.goal || '' },
      { label: '病史或運動傷害', value: payloadText(order.payload, 'injuryHistory') },
      { label: '跑步近況', value: payloadText(order.payload, 'runningStatus') },
      { label: '發票方式', value: payloadText(order.payload, 'invoiceDelivery') },
      { label: '載具或信箱', value: payloadText(order.payload, 'invoiceDetail') },
      { label: recordText(order.payload?.registrationQuestionAnswer as Record<string, unknown>, 'title') || '報名自訂問題', value: recordText(order.payload?.registrationQuestionAnswer as Record<string, unknown>, 'answer') },
      { label: '統編與抬頭', value: payloadText(order.payload, 'taxInvoiceInfo') },
      { label: '教練代課同意', value: consentText('coachSubstituteConsent') },
      { label: '課程規範同意', value: consentText('rulesConsent') },
      { label: '報名最終同意', value: consentText('finalConsent') },
      { label: '同意時間', value: recordText(agreements, 'agreedAt') },
      { label: '課程條款版本', value: recordText(agreements, 'courseTermsVersion') },
      { label: '退費政策版本', value: recordText(agreements, 'refundPolicyVersion') },
      { label: '隱私政策版本', value: recordText(agreements, 'privacyPolicyVersion') },
      { label: '發票說明版本', value: recordText(agreements, 'invoiceNoticeVersion') },
    ].filter((detail) => detail.value)

    return {
      id: order.id,
      orderKind: 'course' as const,
      registrationStatus: order.registration_status,
      orderNumber: '',
      studentName: order.name,
      email: order.email,
      courseName: courseSeasons.find((season) => season.id === order.season_id)?.courseOverrides[order.course_slug || '']?.name || order.preferred_course,
      courseSlug: order.course_slug || '',
      seasonId: order.season_id || '',
      seasonName: courseSeasons.find((season) => season.id === order.season_id)?.name || '舊版報名',
      amountText: order.amount_text,
      transferLastFive: order.transfer_last_five,
      status: isPaymentOrderStatus(order.status) ? order.status : 'pending_review',
      submittedAt: order.payment_submitted_at || order.created_at,
      notes: order.notes,
      reviewNote: order.review_note,
      paymentReference: '',
      paymentChannelLabel: '',
      assignedAccount: '',
      inventoryReserved: false,
      items: [] as string[],
      registrationDetails,
      registrationChannel: registrationChannelFromStored(order),
      studentType: storedStudentType(order),
      attendanceAnomalies,
      openAttendanceAnomalyCount: attendanceAnomalies.filter((anomaly) => anomaly.status === 'open').length,
    }
  })

  const shopDashboardOrders = shopOrders.map((order) => {
    const orderItems = shopItemsByOrder.get(order.id) ?? []

    return {
      id: order.id,
      orderKind: 'shop' as const,
      orderNumber: order.order_number,
      studentName: order.customer_name,
      email: order.email || '',
      courseName: order.order_number,
      courseSlug: '',
      seasonId: '',
      seasonName: '',
      amountText: formatAmount(order.total_amount),
      transferLastFive: order.transfer_last_five || '',
      status: isPaymentOrderStatus(order.status) ? order.status : 'pending_transfer',
      submittedAt: order.payment_submitted_at || order.created_at,
      notes: order.fulfillment_note || '',
      reviewNote: order.review_note,
      paymentReference: '',
      paymentChannelLabel: '跑班自取',
      assignedAccount: '不適用（跑班自取）',
      inventoryReserved: order.inventory_reserved ?? true,
      items: orderItems.map((item) => {
        const option = [item.variant_id, item.size ? `尺碼 ${item.size}` : '', formatSelectedSpecifications(item.selected_specifications)].filter(Boolean).join(' / ')
        return `${item.name}${option ? ` - ${option}` : ''} x ${item.quantity}`
      }),
      registrationDetails: shopInvoiceDetails(shopInvoiceDisplay(order, orders)),
      attendanceAnomalies: [],
      openAttendanceAnomalyCount: 0,
    }
  })

  const dashboardOrders = [...courseDashboardOrders, ...shopDashboardOrders].sort((a, b) =>
    String(b.submittedAt ?? '').localeCompare(String(a.submittedAt ?? ''))
  )

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const overview = {
    studentCount: students.length,
    coachCount: allCoachAccounts.filter((coach) => coach.status === 'enabled').length,
    pendingOrderCount: dashboardOrders.filter((order) => order.status === 'pending_review').length,
    approvedOrderCount: dashboardOrders.filter((order) => order.status === 'approved').length,
    unopenedPlanCount: students.filter((student) => !student.planEnabled).length,
    recentFeedbackCount: feedback.filter((item) => new Date(item.created_at).getTime() >= sevenDaysAgo).length,
    productCount: shopProducts.length,
    lowStockCount: shopProducts.filter((product) => !product.isPreorder && product.stockQuantity <= 3).length,
    paymentAccountCount: paymentAccounts.filter((account) => account.active).length,
    openAttendanceAnomalyCount: courseDashboardOrders.reduce((sum, order) => sum + order.openAttendanceAnomalyCount, 0),
  }

  const courseCapacity = courseSeasons.flatMap((season) =>
    applyCourseOverrides(season.courseOverrides, { includeInactive: true, onlyConfigured: true }).map((course) => {
      const courseOrders = coursePaymentOrders.filter((order) =>
        order.course_slug === course.slug && order.season_id === season.id
      )
      const paidCount = courseOrders.filter((order) => isActiveEnrollment(order) && order.status === 'approved').length
      const capacity = season.courseCapacities[course.slug] ?? 40
      return {
        slug: course.slug,
        name: course.name,
        seasonId: season.id,
        seasonName: season.name,
        capacity,
        paidCount,
        pendingTransferCount: courseOrders.filter((order) => isActiveEnrollment(order) && order.status === 'pending_transfer').length,
        pendingReviewCount: courseOrders.filter((order) => isActiveEnrollment(order) && order.status === 'pending_review').length,
        ...courseSeatAvailability(capacity, courseOrders.filter((order) => isActiveEnrollment(order) && (SEAT_HOLDING_STATUSES as readonly string[]).includes(order.status)).length),
      }
    })
  )
  const adminCourseCatalog = [
    ...allCourses,
    ...managedCourses.filter((course) => !allCourses.some((template) => template.slug === course.slug)),
  ]

  return json({
    admin: auth.adminProfile,
    overview,
    students,
    coaches,
    orders: dashboardOrders,
    courseCapacity,
    products: shopProducts,
    paymentAccounts,
    courseSeasons,
    seasonSyncSources: seasonSyncSources.map((source) => ({
      id: source.id,
      seasonId: source.season_id,
      provider: source.provider,
      spreadsheetId: source.external_id,
      sourceUrl: source.source_url,
      active: source.active,
      lastSyncedAt: source.last_synced_at,
      lastResult: source.last_result ?? {},
      lastError: source.last_error,
      updatedAt: source.updated_at,
    })),
    siteContent,
    courses: adminCourseCatalog.map((course) => ({
      slug: course.slug,
      name: course.name,
      weekday: course.weekday,
      location: course.location,
      period: course.period,
      classTime: course.classTime,
      meetingPoint: course.meetingPoint,
      feeNote: course.feeNote,
      campaignLabel: course.campaignLabel,
      slogan: course.slogan,
      targetAudience: course.targetAudience,
      focus: course.focus,
      benefits: course.benefits,
      trainingItems: course.trainingItems,
      suitableFor: course.suitableFor,
      enrollmentNote: course.enrollmentNote,
      signupUrl: course.signupUrl || '',
      coachKeys: siteContent.courseOverrides[course.slug]?.coachKeys
        ?? getDefaultCourseCoachKeys(course.slug),
    })),
    coachOptions: coaches
      .filter((coach) => coach.coachEnabled)
      .map((coach) => ({ id: coach.id, name: coach.name, email: coach.email })),
    coachAccounts: allCoachAccounts,
    coachPublicProfiles: publicCoachRows.map((row) => ({
      coachKey: row.coach_key,
      displayName: publicCoachProfiles[row.coach_key]?.displayName || row.display_name || row.coach_key,
      ownerProfileId: row.owner_profile_id ?? null,
      verificationEmail: row.verification_email ?? '',
    })),
  })
}
