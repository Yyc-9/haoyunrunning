import { questionConfigError } from '@/lib/course-registration-question'
import { isActiveEnrollment, SEAT_HOLDING_STATUSES, courseSeatAvailability } from '@/lib/course-capacity'
import { courseBillingInputError } from '@/lib/admin-course-validation'
import { randomUUID } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'
import { readAllRowsResult } from '@/lib/supabase-pagination'
import { getAdminProfile } from '@/lib/admin-auth'
import { registrationChannelFromStored, registrationChannelLabel } from '@/lib/registration-channel'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { shopProductFromRow, sizeStockError, type ShopProductRow } from '@/lib/shop-products'
import { shopInvoiceDisplay, shopInvoiceDetails } from '@/lib/shop-invoice'
import { formatSelectedSpecifications } from '@/lib/product-specifications'
import { allCourses } from '@/lib/goodluck-data'
import { coachPublicProfilesFromRows, getDefaultCourseCoachKeys, type CoachPublicProfile, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import { applyCourseSeasonToContent, nextCourseSeasonIdentity, type CourseSeasonStatus } from '@/lib/course-seasons'
import { getCourseSeasons } from '@/lib/course-seasons-server'
import { archivedSeasonResponse } from '@/lib/season-write-guard'
import { defaultCourseBillingConfig, normalizeCourseBillingConfig } from '@/lib/course-pricing'
import { applyCourseOverrides } from '@/lib/managed-courses'
import { courseDataWithDisplayOrder, normalizeDisplayOrder } from '@/lib/course-sort'
import { normalizeScheduleBadge, scheduleBadgeWrittenToDatabase } from '@/lib/schedule-badge'
import {
  defaultSiteContent,
  isSafePublicUrl,
  normalizeActivities,
  normalizeAboutContent,
  normalizeAchievementsContent,
  normalizeAnniversaryContent,
  normalizeBrandContent,
  normalizeCourseOverrides,
  normalizeCoursesPageContent,
  normalizeHeroSlides,
  normalizeHomeContent,
  normalizePageMedia,
  normalizeSeasonalUpdate,
  normalizeTeamContent,
  normalizeTestimonialsContent,
  siteContentFromRows,
} from '@/lib/site-content'

type PaymentOrderStatus = 'pending_transfer' | 'pending_review' | 'approved' | 'rejected'

const paymentOrderStatuses = new Set<string>(['pending_transfer', 'pending_review', 'approved', 'rejected'])

type ProfileRow = {
  id: string
  role: 'student' | 'coach' | 'admin'
  name: string
  email: string
  program: string | null
  goal: string | null
  pb: string | null
  created_at: string
}

type CoachStudentRow = {
  id: string
  coach_id: string
  student_id: string
  active: boolean
  created_at: string
}

type SignupLeadRow = {
  id: string
  source: string
  name: string
  email: string
  phone: string
  preferred_course: string
  course_slug: string
  season_id: string | null
  course_season_course_id: string | null
  course_capacity: number
  registration_identity: string | null
  registration_status: 'active' | 'cancelled' | 'duplicate'
  enrollment_timing: string | null
  calculated_amount: number | null
  pricing_snapshot: Record<string, unknown> | null
  price_locked_until: string | null
  billing_start_session_date: string | null
  prior_attendance_claimed: boolean
  attendance_verification_status: string | null
  amount_text: string
  transfer_last_five: string
  status: string
  notes: string
  running_experience: string
  goal: string
  payload: Record<string, unknown> | null
  review_note: string | null
  created_at: string
  payment_submitted_at: string | null
}

type CourseAttendanceRow = {
  id: string
  enrollment_id: string
  course_season_course_id: string
  session_date: string
  status: 'present' | 'absent' | 'excused' | 'makeup'
  note: string
  marked_at: string
}

type CourseAttendanceDeductionRow = {
  enrollment_id: string
  session_date: string
  deducted_by: string
  deducted_at: string
}

type CourseSessionCancellationRow = {
  course_season_course_id: string
  session_date: string
}

type CourseAttendanceResolutionRow = {
  attendance_id: string
  enrollment_id: string
  outcome: 'supplement_paid' | 'waived'
  note: string
  resolved_at: string
}

function payloadText(payload: Record<string, unknown> | null, key: string) {
  const value = payload?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

function storedStudentType(order: { registration_identity?: string | null; payload?: Record<string, unknown> | null }) {
  const identity = (typeof order.registration_identity === 'string' ? order.registration_identity.trim() : '') || payloadText(order.payload ?? null, 'studentType')
  return identity === 'new' || identity === 'returning' ? identity : null
}

function recordText(value: Record<string, unknown> | null, key: string) {
  const item = value?.[key]
  return typeof item === 'string' ? item.trim() : ''
}

function recordNumber(value: Record<string, unknown> | null, key: string) {
  const item = Number(value?.[key])
  return Number.isFinite(item) ? item : null
}

function normalizeCoachList(value: unknown) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => cleanText(item).slice(0, 180))
    .filter(Boolean)
    .slice(0, 20)
}

function normalizeCoachFocus(value: unknown, fallback: number) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? Math.max(0, Math.min(100, Math.round(numeric))) : fallback
}

function normalizeAdminCoachProfile(value: unknown) {
  const source = value && typeof value === 'object' ? value as Partial<CoachPublicProfile> : {}
  const avatarUrl = cleanText(source.avatarUrl).slice(0, 2000)
  const fullBodyImageUrl = cleanText(source.fullBodyImageUrl).slice(0, 2000)
  if ((avatarUrl && !isSafePublicUrl(avatarUrl)) || (fullBodyImageUrl && !isSafePublicUrl(fullBodyImageUrl))) {
    return null
  }

  const displayName = cleanText(source.displayName).slice(0, 120)
  if (!displayName) return null

  return {
    display_name: displayName,
    nickname: cleanText(source.nickname).slice(0, 80),
    role_title: cleanText(source.role).slice(0, 180),
    bio: cleanText(source.bio).slice(0, 1600),
    avatar_url: avatarUrl,
    full_body_image_url: fullBodyImageUrl || avatarUrl,
    avatar_focus_x: normalizeCoachFocus(source.avatarFocusX, 50),
    avatar_focus_y: normalizeCoachFocus(source.avatarFocusY, 18),
    full_body_focus_x: normalizeCoachFocus(source.fullBodyFocusX, 50),
    full_body_focus_y: normalizeCoachFocus(source.fullBodyFocusY, 10),
    specialties: normalizeCoachList(source.specialties),
    style: cleanText(source.style).slice(0, 1000),
    achievements: normalizeCoachList(source.achievements),
    certifications: normalizeCoachList(source.certifications),
    profile_initialized: true,
    published: source.published !== false,
  }
}

type ShopOrderRow = {
  id: string
  order_number: string
  customer_name: string
  contact: string
  email: string | null
  fulfillment_note: string | null
  item_count: number
  status: string
  transfer_last_five: string | null
  payment_submitted_at: string | null
  reviewed_at: string | null
  review_note: string | null
  subtotal: number | null
  total_amount: number | null
  payment_reference: string | null
  payment_account_id: string | null
  payment_account_label: string | null
  inventory_reserved: boolean | null
  invoice_delivery: string | null
  invoice_detail: string | null
  tax_invoice_info: string | null
  created_at: string
}

type ShopOrderItemRow = {
  order_id: string
  product_id: string
  name: string
  quantity: number
  price: number
  variant_id: string | null
  size: string | null
  selected_specifications?: unknown
}

type PaymentAccountRow = {
  id: string
  label: string
  account_name: string
  bank_name: string
  bank_code: string
  account_number: string
  active: boolean
  weight: number
  last_assigned_at: string | null
  created_at: string
  updated_at: string
}

type CoachAccountAllowlistRow = {
  id: string
  coach_key: string
  email: string
  status: 'pending' | 'enabled' | 'disabled'
  profile_id: string | null
  created_at: string
  updated_at: string
  enabled_at: string | null
  disabled_at: string | null
}

type CourseSeasonSyncSourceRow = {
  id: string
  season_id: string
  provider: 'google_sheets'
  external_id: string
  source_url: string
  active: boolean
  last_synced_at: string | null
  last_result: Record<string, unknown> | null
  last_error: string
  updated_at: string
}

type AdminPatchBody =
  | { action?: 'restore_course_season'; seasonId?: string; reason?: string }
  | { action?: 'create_coach_account'; name?: string; kind?: 'coach' | 'assistant'; verificationEmail?: string }
  | { action?: 'register_coach_account'; coachKey?: string; verificationEmail?: string; note?: string }
  | { action?: 'set_coach_account_status'; allowlistId?: string; enabled?: boolean; reason?: string }
  | { action?: 'link_coach_public_profile'; userId?: string; coachKey?: string }
  | { action?: 'set_coach_role'; userId?: string; enabled?: boolean }
  | { action?: 'create_coach_invite'; coachKey?: string; verificationEmail?: string }
  | { action?: 'review_order'; orderId?: string; orderKind?: 'course' | 'shop'; status?: PaymentOrderStatus; reviewNote?: string; confirmReceipt?: boolean }
  | { action?: 'resolve_attendance_anomaly'; attendanceId?: string; outcome?: 'supplement_paid' | 'waived' | 'reopen'; resolutionNote?: string }
  | { action?: 'delete_order'; orderId?: string; orderKind?: 'course' | 'shop' }
  | { action?: 'bind_student'; studentId?: string; coachId?: string }
  | { action?: 'unbind_student'; bindingId?: string }
  | { action?: 'update_product'; productId?: string; name?: string; category?: string; stockQuantity?: number; stockBySize?: Record<string, number> | null; isPreorder?: boolean; price?: number; active?: boolean; image?: string; video?: string; tags?: string; sizes?: string; variants?: Array<{ id?: string; name?: string; image?: string; detailImages?: string[] }>; summary?: string; description?: string; gallery?: string[]; highlights?: string; specifications?: Array<{ label?: string; value?: string }>; usageNotes?: string; externalUrl?: string }
  | { action?: 'create_product'; name?: string; category?: string; stockQuantity?: number; stockBySize?: Record<string, number> | null; isPreorder?: boolean; price?: number; active?: boolean; image?: string; video?: string; tags?: string; sizes?: string; variants?: Array<{ id?: string; name?: string; image?: string; detailImages?: string[] }>; summary?: string; description?: string; gallery?: string[]; highlights?: string; specifications?: Array<{ label?: string; value?: string }>; usageNotes?: string; externalUrl?: string }
  | { action?: 'delete_product'; productId?: string }
  | { action?: 'save_site_content'; section?: string; value?: unknown }
  | { action?: 'save_site_contents'; entries?: Array<{ section?: string; value?: unknown }> }
  | { action?: 'save_coach_public_profile'; coachKey?: string; value?: unknown }
  | { action?: 'save_season_course'; seasonId?: string; courseSlug?: string; value?: unknown; capacity?: number; billingConfig?: unknown }
  | { action?: 'save_course_display_order'; seasonId?: string; orders?: Array<{ courseSlug?: string; displayOrder?: number }> }
  | { action?: 'create_season_course'; seasonId?: string; templateSlug?: string; name?: string }
  | { action?: 'duplicate_season_course'; seasonId?: string; courseSlug?: string }
  | { action?: 'delete_season_course'; seasonId?: string; courseSlug?: string }
  | { action?: 'create_next_course_season'; sourceSeasonId?: string }
  | { action?: 'delete_course_season'; seasonId?: string }
  | { action?: 'activate_course_season'; seasonId?: string }
  | { action?: 'update_course_season_status'; seasonId?: string; status?: CourseSeasonStatus }
  | { action?: 'create_payment_account'; label?: string; accountName?: string; bankName?: string; bankCode?: string; accountNumber?: string; weight?: number }
  | { action?: 'toggle_payment_account'; accountId?: string; active?: boolean }

const noStoreHeaders = {
  'Cache-Control': 'no-store',
}

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...noStoreHeaders,
      ...(init?.headers ?? {}),
    },
  })
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeEmail(value: unknown) {
  return cleanText(value).toLowerCase()
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

type AuthUserSummary = {
  id: string
  email?: string | null
  email_confirmed_at?: string | null
}

type AuthUserLookup = {
  user: AuthUserSummary | null
  error: string | null
}

async function listAuthUsers() {
  if (!supabaseAdmin) return { users: [] as AuthUserSummary[], error: 'Supabase 尚未設定。' }
  const users: AuthUserSummary[] = []
  const perPage = 1000
  for (let page = 1; page <= 100; page += 1) {
    const result = await supabaseAdmin.auth.admin.listUsers({ page, perPage })
    if (result.error) return { users: [], error: result.error.message || '無法讀取登入帳號。' }
    const pageUsers = result.data?.users ?? []
    users.push(...pageUsers.map((user) => ({
      id: user.id,
      email: user.email,
      email_confirmed_at: user.email_confirmed_at,
    })))
    if (pageUsers.length < perPage) return { users, error: null }
  }
  return { users: [], error: '登入帳號數量超過單次管理範圍，請稍後再試。' }
}

async function findAuthUserByEmail(email: string): Promise<AuthUserLookup> {
  const result = await listAuthUsers()
  if (result.error) {
    console.warn('[admin] Unable to read auth users for coach account action.', result.error)
    return { user: null, error: result.error }
  }
  return {
    user: result.users.find((user) => normalizeEmail(user.email) === email) ?? null,
    error: null,
  }
}

function coachAccountActionError(error: { code?: string | null; message?: string | null } | null | undefined) {
  const message = error?.message || ''
  const known = [
    'admin_required',
    'allowlist_missing',
    'allowlist_disabled',
    'email_mismatch',
    'email_unverified',
    'profile_missing',
    'identity_collision',
    'identity_owned',
    'email_conflict',
    'admin_protected',
  ].find((key) => message.includes(key))
  if (error?.code === 'PGRST202' || error?.code === '42P01') {
    return { status: 503, error: '教練帳號資料庫功能尚未更新，請先套用管理員審閱的 SQL。' }
  }
  if (known === 'admin_required') return { status: 403, error: '目前帳號沒有管理員權限。' }
  if (known === 'allowlist_missing') return { status: 404, error: '找不到這筆教練帳號登記。' }
  if (known === 'allowlist_disabled') return { status: 409, error: '這筆教練帳號已明確停用，請先由管理員重新啟用。' }
  if (known === 'email_unverified') return { status: 409, error: '此信箱尚未完成驗證，完成驗證後才能啟用教練帳號。' }
  if (known === 'email_mismatch') return { status: 409, error: '登入信箱與管理員登記不一致。' }
  if (known === 'profile_missing') return { status: 409, error: '找不到要啟用的帳號資料。' }
  if (known === 'admin_protected') return { status: 409, error: '管理員帳號保留管理員權限，不能用教練停用操作。' }
  if (['identity_collision', 'identity_owned', 'email_conflict'].includes(known || '')) {
    return { status: 409, error: '教練信箱或公開身份已連結其他帳號，未套用這次變更。' }
  }
  return { status: 500, error: message || '教練帳號操作失敗。' }
}

function commaSeparated(value: unknown) {
  return cleanText(value)
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20)
}

function lineSeparated(value: unknown) {
  return cleanText(value)
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 30)
}

function cleanSpecifications(value: unknown) {
  if (!Array.isArray(value)) return []

  return value.slice(0, 30).flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as { label?: unknown; value?: unknown }
    const label = cleanText(row.label).slice(0, 80)
    const specificationValue = cleanText(row.value).slice(0, 300)
    return label && specificationValue ? [{ label, value: specificationValue }] : []
  })
}

function cleanGallery(value: unknown) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => cleanText(item))
    .filter((item) => item && isSafePublicUrl(item) && isSafeProductMedia(item))
    .slice(0, 12)
}

function cleanProductVariants(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.slice(0, 20).flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as { id?: unknown; name?: unknown; image?: unknown; detailImages?: unknown }
    const id = cleanText(row.id).slice(0, 100)
    const name = cleanText(row.name).slice(0, 100)
    const image = cleanText(row.image)
    const rawDetailImages = Array.isArray(row.detailImages) ? row.detailImages : []
    const detailImages = cleanGallery(rawDetailImages)
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || !name || !image || !isSafePublicUrl(image) || !isSafeProductMedia(image) || detailImages.length !== rawDetailImages.length) return []
    return [{ id, name, image, detailImages }]
  })
}

function isSafeProductMedia(value: string) {
  if (value.startsWith('/') && !value.startsWith('//')) return true

  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname.endsWith('.supabase.co') &&
      url.pathname.startsWith('/storage/v1/object/public/site-media/products/')
    )
  } catch {
    return false
  }
}

function isPaymentOrderStatus(value: string): value is PaymentOrderStatus {
  return paymentOrderStatuses.has(value)
}

function isOptionalSchemaError(error: { code?: string; message?: string } | null) {
  if (!error) return false

  return (
    error.code === '42P01' ||
    error.code === '42703' ||
    /schema cache|does not exist|column .* does not exist/i.test(error.message ?? '')
  )
}

function formatAmount(value: number | null | undefined) {
  if (!value) return '待確認'
  return `NT$${(value / 100).toFixed(0)}`
}

async function requireAdmin(request: NextRequest) {
  if (!supabaseAdmin) {
    return { error: json({ error: 'Supabase 尚未設定。' }, { status: 500 }) }
  }

  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) {
    return { error: json({ error: '請先登入管理員帳號。' }, { status: 401 }) }
  }

  const adminProfile = await getAdminProfile(user)
  if (!adminProfile) {
    return { error: json({ error: '目前帳號沒有管理員權限。' }, { status: 403 }) }
  }

  return { user, adminProfile }
}

function firstByKey<T extends Record<string, unknown>>(rows: T[], key: keyof T) {
  const map = new Map<string, T>()
  rows.forEach((row) => {
    const value = row[key]
    if (typeof value === 'string' && value && !map.has(value)) {
      map.set(value, row)
    }
  })
  return map
}

async function countExact(
  query: PromiseLike<{ count: number | null; error: { message?: string; code?: string } | null }>,
  optional = false,
) {
  const result = await query
  if (result.error) {
    if (optional && isOptionalSchemaError(result.error)) return 0
    throw new Error(result.error.message || '讀取管理員後台失敗。')
  }
  return result.count ?? 0
}

async function getAdminOverview(request: NextRequest) {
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

type AdminOrderAnomaly = {
  attendanceId: string
  sessionDate: string
  billingStartSessionDate: string
  status: 'open' | 'resolved'
  outcome: '' | 'supplement_paid' | 'waived'
  resolutionNote: string
  resolvedAt: string | null
  markedAt: string
}

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get('scope') === 'overview') return getAdminOverview(request)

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

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (auth.error) return auth.error

  const body = (await request.json().catch(() => ({}))) as AdminPatchBody

  if (body.action === 'restore_course_season') {
    return json({ error: '季度已永久封存，不再提供解除封存。' }, { status: 409 })
  }

  const archiveError = await archivedSeasonResponse({
    seasonId: 'seasonId' in body ? body.seasonId : undefined,
    enrollmentId: 'orderId' in body && body.orderKind !== 'shop' ? body.orderId : undefined,
    attendanceId: 'attendanceId' in body ? body.attendanceId : undefined,
  })
  if (archiveError) return archiveError

  if (body.action === 'save_season_course') {
    const seasonId = cleanText(body.seasonId)
    const courseSlug = cleanText(body.courseSlug)
    const capacity = Number(body.capacity)
    const questionError = questionConfigError((body.value as Record<string, unknown> | null)?.registrationQuestion)
    if (questionError) return json({ error: questionError }, { status: 400 })
    const normalized = normalizeCourseOverrides({ [courseSlug]: body.value })[courseSlug]

    if (!seasonId || !/^[a-z0-9-]{1,120}$/.test(courseSlug) || !normalized) {
      return json({ error: '季度或課程資料無效。' }, { status: 400 })
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      return json({ error: '班級名額必須是 1 至 500 之間的整數。' }, { status: 400 })
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(normalized.startTime || '')) {
      return json({ error: '請設定有效的課程開始時間，才能進行教練到課簽到。' }, { status: 400 })
    }

    const { data: season, error: seasonError } = await supabaseAdmin!
      .from('course_seasons')
      .select('code, is_current')
      .eq('id', seasonId)
      .single()
    if (seasonError || !season) {
      return json({ error: seasonError?.message || '找不到這個季度。' }, { status: 404 })
    }
    const { data: existingCourse, error: existingCourseError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('id, course_data')
      .eq('season_id', seasonId)
      .eq('course_slug', courseSlug)
      .maybeSingle()
    if (existingCourseError || !existingCourse) {
      return json({ error: existingCourseError?.message || '找不到這一季的課程。' }, { status: 404 })
    }
    const baseCourse = allCourses.find((course) => course.slug === courseSlug)
      ?? allCourses.find((course) => course.slug === normalized.templateSlug)
    const billingError = courseBillingInputError(body.billingConfig)
    if (billingError) return json({ error: billingError }, { status: 400 })
    const billingConfig = normalizeCourseBillingConfig(
      body.billingConfig,
      defaultCourseBillingConfig({
        period: String(normalized.period || baseCourse?.period || ''),
        weekday: String(normalized.weekday || baseCourse?.weekday || ''),
      }, season.code)
    )
    if (season.is_current && (!billingConfig.scheduleReady || billingConfig.sessionDates.length === 0)) {
      return json({ error: '前台招生季度必須先完成實際收費課次設定。' }, { status: 400 })
    }

    const storedBadge = normalizeScheduleBadge((existingCourse.course_data as { scheduleBadge?: unknown } | null)?.scheduleBadge)
    const writtenBadge = scheduleBadgeWrittenToDatabase(normalized.scheduleBadge, storedBadge, process.env.VERCEL_ENV)
    if (writtenBadge) normalized.scheduleBadge = writtenBadge
    else delete normalized.scheduleBadge
    const storedOrder = normalizeDisplayOrder((existingCourse.course_data as { displayOrder?: unknown } | null)?.displayOrder)
    if (storedOrder === undefined) delete normalized.displayOrder
    else normalized.displayOrder = storedOrder

    const { data: seasonCourse, error } = await supabaseAdmin!
      .from('course_season_courses')
      .upsert({
        season_id: seasonId,
        course_slug: courseSlug,
        course_data: normalized,
        capacity,
        billing_config: billingConfig,
        start_time: normalized.startTime,
        time_zone: 'Asia/Taipei',
      }, { onConflict: 'season_id,course_slug' })
      .select('id, season_id, course_slug, course_data, capacity, billing_config')
      .single()

    if (error || !seasonCourse) {
      return json({ error: error?.message || '季度課程儲存失敗。' }, { status: 500 })
    }

    revalidateTag('site-content')
    return json({ seasonCourse, message: '已儲存到這一季；若為當前招生季度，前台也已同步。' })
  }

  if (body.action === 'save_course_display_order') {
    const seasonId = cleanText(body.seasonId)
    const orders = Array.isArray(body.orders) ? body.orders.slice(0, 100) : []
    const normalizedOrders = orders.flatMap((item) => {
      const courseSlug = cleanText(item?.courseSlug)
      const displayOrder = normalizeDisplayOrder(item?.displayOrder)
      return /^[a-z0-9-]{1,120}$/.test(courseSlug) && displayOrder !== undefined ? [{ courseSlug, displayOrder }] : []
    })
    if (!seasonId || !normalizedOrders.length || normalizedOrders.length !== orders.length || new Set(normalizedOrders.map((item) => item.courseSlug)).size !== normalizedOrders.length) {
      return json({ error: '課表順序資料無效。' }, { status: 400 })
    }
    const { data: rows, error: rowsError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('id, course_slug, course_data')
      .eq('season_id', seasonId)
    if (rowsError) return json({ error: rowsError.message }, { status: 500 })
    const bySlug = new Map((rows ?? []).map((row) => [row.course_slug, row]))
    if (normalizedOrders.some((item) => !bySlug.has(item.courseSlug))) {
      return json({ error: '找不到要調整順序的課程。' }, { status: 404 })
    }
    const displayOrders = []
    for (const item of normalizedOrders) {
      const row = bySlug.get(item.courseSlug)
      const courseData = row ? courseDataWithDisplayOrder(row.course_data, item.displayOrder) : null
      if (!row || !courseData) return json({ error: '課表順序資料無效。' }, { status: 400 })
      const { data, error } = await supabaseAdmin!
        .from('course_season_courses')
        .update({ course_data: courseData })
        .eq('id', row.id)
        .select('season_id, course_slug, course_data')
        .single()
      if (error || !data) return json({ error: error?.message || '課表順序儲存失敗。' }, { status: 500 })
      displayOrders.push(data)
    }
    revalidateTag('site-content')
    return json({ displayOrders, message: '課表顯示順序已儲存，前台課表會依這個順序排列。' })
  }

  if (body.action === 'create_season_course') {
    const seasonId = cleanText(body.seasonId)
    const templateSlug = cleanText(body.templateSlug)
    const name = cleanText(body.name).slice(0, 180)
    const template = allCourses.find((course) => course.slug === templateSlug)
    if (!seasonId || !template || !name) {
      return json({ error: '請選擇版型並填寫新課程名稱。' }, { status: 400 })
    }

    const [{ data: season, error: seasonError }, { data: existingCourses, error: coursesError }] = await Promise.all([
      supabaseAdmin!.from('course_seasons').select('id, code').eq('id', seasonId).maybeSingle(),
      supabaseAdmin!.from('course_season_courses').select('course_slug').eq('season_id', seasonId),
    ])
    if (seasonError || !season) return json({ error: seasonError?.message || '找不到這個季度。' }, { status: 404 })
    if (coursesError) return json({ error: coursesError.message }, { status: 500 })

    const usedSlugs = new Set((existingCourses ?? []).map((course) => course.course_slug))
    let courseSlug = template.slug
    let suffix = 2
    while (usedSlugs.has(courseSlug)) {
      courseSlug = `${template.slug}-${suffix}`
      suffix += 1
    }
    const courseData = normalizeCourseOverrides({
      [courseSlug]: {
        active: false,
        templateSlug: template.slug,
        name,
        weekday: template.weekday,
        location: template.location,
        period: template.period,
        classTime: template.classTime,
        meetingPoint: template.meetingPoint,
        feeNote: template.feeNote,
        campaignLabel: template.campaignLabel,
        slogan: template.slogan,
        targetAudience: template.targetAudience,
        focus: template.focus,
        benefits: template.benefits,
        suitableFor: template.suitableFor,
        enrollmentNote: template.enrollmentNote,
        signupUrl: `/courses/${courseSlug}/register`,
        coachKeys: getDefaultCourseCoachKeys(template.slug),
      },
    })[courseSlug]
    const billingConfig = {
      ...defaultCourseBillingConfig(template, season.code),
      scheduleReady: false,
      sessionDates: [],
    }
    const { data: seasonCourse, error } = await supabaseAdmin!
      .from('course_season_courses')
      .insert({
        season_id: seasonId,
        course_slug: courseSlug,
        course_data: courseData,
        capacity: 40,
        billing_config: billingConfig,
      })
      .select('id, season_id, course_slug, course_data, capacity, billing_config')
      .single()
    if (error || !seasonCourse) return json({ error: error?.message || '新增季度課程失敗。' }, { status: 500 })
    revalidateTag('site-content')
    return json({ seasonCourse, message: `已新增「${name}」；完成日期、教練與計價後再開啟對外顯示。` })
  }

  if (body.action === 'duplicate_season_course') {
    const seasonId = cleanText(body.seasonId)
    const sourceSlug = cleanText(body.courseSlug)
    if (!seasonId || !/^[a-z0-9-]{1,120}$/.test(sourceSlug)) {
      return json({ error: '季度或來源課程無效。' }, { status: 400 })
    }
    const [{ data: source, error: sourceError }, { data: existingCourses, error: coursesError }] = await Promise.all([
      supabaseAdmin!
        .from('course_season_courses')
        .select('course_slug, course_data, capacity, billing_config')
        .eq('season_id', seasonId)
        .eq('course_slug', sourceSlug)
        .maybeSingle(),
      supabaseAdmin!.from('course_season_courses').select('course_slug').eq('season_id', seasonId),
    ])
    if (sourceError || !source) return json({ error: sourceError?.message || '找不到要複製的課程。' }, { status: 404 })
    if (coursesError) return json({ error: coursesError.message }, { status: 500 })
    const usedSlugs = new Set((existingCourses ?? []).map((course) => course.course_slug))
    let suffix = 2
    let courseSlug = `${sourceSlug}-${suffix}`
    while (usedSlugs.has(courseSlug)) {
      suffix += 1
      courseSlug = `${sourceSlug}-${suffix}`
    }
    const sourceData = normalizeCourseOverrides({ [sourceSlug]: source.course_data })[sourceSlug] ?? {}
    const courseData = normalizeCourseOverrides({
      [courseSlug]: {
        ...sourceData,
        active: false,
        templateSlug: sourceData.templateSlug || allCourses.find((course) => course.slug === sourceSlug)?.slug,
        name: `${sourceData.name || sourceSlug}（複本）`,
        signupUrl: `/courses/${courseSlug}/register`,
      },
    })[courseSlug]
    if (courseData) delete courseData.displayOrder
    const { data: seasonCourse, error } = await supabaseAdmin!
      .from('course_season_courses')
      .insert({
        season_id: seasonId,
        course_slug: courseSlug,
        course_data: courseData,
        capacity: source.capacity,
        billing_config: {
          ...(source.billing_config && typeof source.billing_config === 'object' ? source.billing_config : {}),
          scheduleReady: false,
          sessionDates: [],
        },
      })
      .select('id, season_id, course_slug, course_data, capacity, billing_config')
      .single()
    if (error || !seasonCourse) return json({ error: error?.message || '複製課程失敗。' }, { status: 500 })
    revalidateTag('site-content')
    return json({ seasonCourse, message: '課程複本已建立；完成設定前不會顯示於前台。' })
  }

  if (body.action === 'delete_season_course') {
    const seasonId = cleanText(body.seasonId)
    const courseSlug = cleanText(body.courseSlug)
    if (!seasonId || !/^[a-z0-9-]{1,120}$/.test(courseSlug)) {
      return json({ error: '季度或課程資料無效。' }, { status: 400 })
    }
    const { data: offering, error: offeringError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('id, course_data')
      .eq('season_id', seasonId)
      .eq('course_slug', courseSlug)
      .maybeSingle()
    if (offeringError || !offering) return json({ error: offeringError?.message || '找不到要移除的課程。' }, { status: 404 })

    const [enrollmentResult, attendanceResult, cancellationResult, makeupResult] = await Promise.all([
      supabaseAdmin!.from('signup_leads').select('id', { count: 'exact', head: true }).eq('course_season_course_id', offering.id),
      supabaseAdmin!.from('course_attendance_records').select('id', { count: 'exact', head: true }).eq('course_season_course_id', offering.id),
      supabaseAdmin!.from('course_session_cancellations').select('id', { count: 'exact', head: true }).eq('course_season_course_id', offering.id),
      supabaseAdmin!.from('course_makeup_requests').select('id', { count: 'exact', head: true }).or(`original_course_season_course_id.eq.${offering.id},target_course_season_course_id.eq.${offering.id}`),
    ])
    const dependencyError = [enrollmentResult.error, attendanceResult.error, cancellationResult.error, makeupResult.error].find(Boolean)
    if (dependencyError) return json({ error: dependencyError.message || '無法確認課程是否已有資料。' }, { status: 500 })
    if (
      (enrollmentResult.count ?? 0)
      + (attendanceResult.count ?? 0)
      + (cancellationResult.count ?? 0)
      + (makeupResult.count ?? 0)
      > 0
    ) {
      return json({ error: '這門課已有報名、點名、停課或補課資料，不能刪除；請改為關閉對外顯示。' }, { status: 409 })
    }

    const { error: auditError } = await supabaseAdmin!.from('course_catalog_audit_log').insert({
      actor_profile_id: auth.user.id,
      action: 'delete_empty_course_authorized',
      season_id: seasonId,
      course_slug: courseSlug,
      snapshot: offering.course_data ?? {},
    })
    if (auditError) return json({ error: auditError.message || '無法建立刪除稽核記錄。' }, { status: 500 })
    const { error } = await supabaseAdmin!.from('course_season_courses').delete().eq('id', offering.id)
    if (error) return json({ error: error.message || '移除課程失敗。' }, { status: 500 })
    revalidateTag('site-content')
    return json({ message: '空白課程已移除，其他季度與既有資料不受影響。' })
  }

  if (body.action === 'delete_course_season') {
    const seasonId = cleanText(body.seasonId)
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seasonId)) {
      return json({ error: '季度資料無效。' }, { status: 400 })
    }
    const { data, error } = await supabaseAdmin!.rpc('delete_empty_course_season', {
      p_season_id: seasonId,
      p_actor_profile_id: auth.user.id,
    })
    if (error) {
      const status = error.code === 'P0002' ? 404 : ['P0001', '23503'].includes(error.code) ? 409 : 500
      return json({ error: error.code === 'PGRST202' ? '季度刪除功能尚待資料庫更新，請稍後再試；目前未刪除任何資料。' : error.message }, { status })
    }
    revalidateTag('site-content')
    return json({ ...data, message: '空白季度及其課程設定已刪除，其他季度與歷史資料不受影響。' })
  }

  if (body.action === 'create_next_course_season') {
    const sourceSeasonId = cleanText(body.sourceSeasonId)
    const { data: sourceSeason, error: sourceError } = await supabaseAdmin!
      .from('course_seasons')
      .select('id, code, name')
      .eq('id', sourceSeasonId)
      .single()

    if (sourceError || !sourceSeason) {
      return json({ error: sourceError?.message || '找不到要複製的季度。' }, { status: 404 })
    }

    const identity = nextCourseSeasonIdentity(sourceSeason.code)
    const { data: existing } = await supabaseAdmin!
      .from('course_seasons')
      .select('id')
      .eq('code', identity.code)
      .maybeSingle()

    if (existing) {
      return json({ error: `${identity.name} 已經存在，請直接切換管理。` }, { status: 409 })
    }

    const { data: newSeason, error: seasonError } = await supabaseAdmin!
      .from('course_seasons')
      .insert({
        code: identity.code,
        name: identity.name,
        status: 'draft',
        is_current: false,
        created_by: auth.user.id,
      })
      .select('id, code, name')
      .single()

    if (seasonError || !newSeason) {
      return json({ error: seasonError?.message || '建立下一季失敗。' }, { status: 500 })
    }

    const { data: sourceCourses, error: sourceCoursesError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('course_slug, course_data, capacity, billing_config')
      .eq('season_id', sourceSeasonId)

    if (sourceCoursesError) {
      await supabaseAdmin!.from('course_seasons').delete().eq('id', newSeason.id)
      return json({ error: sourceCoursesError.message || '讀取上一季課程失敗。' }, { status: 500 })
    }

    const copiedCourses = (sourceCourses ?? []).map((course) => ({
      season_id: newSeason.id,
      course_slug: course.course_slug,
      course_data: course.course_data,
      capacity: course.capacity,
      billing_config: {
        ...(course.billing_config && typeof course.billing_config === 'object' ? course.billing_config : {}),
        scheduleReady: false,
        sessionDates: [],
      },
    }))

    if (copiedCourses.length > 0) {
      const { error: copyError } = await supabaseAdmin!.from('course_season_courses').insert(copiedCourses)
      if (copyError) {
        await supabaseAdmin!.from('course_seasons').delete().eq('id', newSeason.id)
        return json({ error: copyError.message || '複製課程失敗。' }, { status: 500 })
      }
    }

    revalidateTag('site-content')
    return json({ season: newSeason, message: `${identity.name} 已建立為草稿，來源季度資料仍完整保留。` })
  }

  if (body.action === 'activate_course_season') {
    const seasonId = cleanText(body.seasonId)
    if (!seasonId) return json({ error: '缺少季度 ID。' }, { status: 400 })

    const { data: seasonCourses, error: seasonCoursesError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('course_slug, course_data, billing_config')
      .eq('season_id', seasonId)
    if (seasonCoursesError) return json({ error: seasonCoursesError.message }, { status: 500 })
    const activeCourses = (seasonCourses ?? []).filter((course) => {
      const override = normalizeCourseOverrides({ [course.course_slug]: course.course_data })[course.course_slug]
      return override?.active !== false
    })
    if (activeCourses.length === 0) {
      return json({ error: '請先建立並開啟至少一門對外顯示的課程。' }, { status: 409 })
    }
    const incompleteCourses = activeCourses.filter((course) => {
      const billing = course.billing_config && typeof course.billing_config === 'object'
        ? course.billing_config as { scheduleReady?: unknown; sessionDates?: unknown }
        : {}
      return billing.scheduleReady !== true || !Array.isArray(billing.sessionDates) || billing.sessionDates.length === 0
    })
    if (incompleteCourses.length > 0) {
      return json({ error: `還有 ${incompleteCourses.length} 門對外課程未完成實際收費課次，不能切換前台招生。` }, { status: 409 })
    }

    const { data: season, error } = await supabaseAdmin!.rpc('activate_course_season', { p_season_id: seasonId })
    if (error || !season) {
      return json({ error: error?.message || '切換前台招生季度失敗。' }, { status: 500 })
    }
    revalidateTag('site-content')
    return json({ season, message: '前台訓練課程、日程表與報名頁已切換到新季度。' })
  }

  if (body.action === 'update_course_season_status') {
    const seasonId = cleanText(body.seasonId)
    const status = cleanText(body.status) as CourseSeasonStatus
    const allowedStatuses = new Set<CourseSeasonStatus>(['draft', 'enrolling', 'active', 'completed', 'archived'])
    if (!seasonId || !allowedStatuses.has(status)) {
      return json({ error: '季度狀態無效。' }, { status: 400 })
    }

    const { data: current } = await supabaseAdmin!.from('course_seasons').select('is_current').eq('id', seasonId).single()
    if (current?.is_current && status === 'archived') {
      return json({ error: '請先將前台招生切換到其他季度，再封存這一季。' }, { status: 409 })
    }

    if (status === 'archived') {
      const { error: syncError } = await supabaseAdmin!.from('course_season_sync_sources')
        .update({ active: false, updated_at: new Date().toISOString() }).eq('season_id', seasonId)
      if (syncError) return json({ error: '無法停止季度同步，尚未封存。' }, { status: 500 })
    }

    const { data: season, error } = await supabaseAdmin!
      .from('course_seasons')
      .update({ status })
      .eq('id', seasonId)
      .select('id, code, name, status, is_current')
      .single()
    if (error || !season) {
      return json({ error: error?.message || '更新季度狀態失敗。' }, { status: 500 })
    }
    revalidateTag('site-content')
    return json({ season, message: '季度狀態已更新，報名資料不會被刪除。' })
  }

  if (body.action === 'create_coach_account') {
    const name = cleanText(body.name)
    const email = normalizeEmail(body.verificationEmail)
    if (!name || name.length > 80 || !['coach', 'assistant'].includes(body.kind || '') || !isValidEmail(email)) {
      return json({ error: '請填寫姓名、教練或助教身份，以及有效的登入信箱。' }, { status: 400 })
    }
    const { data: account, error } = await supabaseAdmin!.rpc('admin_create_coach', {
      p_actor_id: auth.user.id, p_name: name, p_kind: body.kind, p_email: email,
    })
    if (error) {
      if (error.code === 'PGRST202') return json({ error: '新增教練功能尚未完成資料庫更新，未新增任何資料。' }, { status: 503 })
      const mapped = coachAccountActionError(error)
      return json({ error: mapped.error }, { status: mapped.status })
    }
    return json({ account, message: account?.status === 'enabled'
      ? '已新增並啟用帳號；可在季度課程分配班級。公開介紹暫不發布。'
      : '已新增並登記登入信箱；完成註冊與信箱驗證後啟用。公開介紹暫不發布。' })
  }

  if (body.action === 'register_coach_account') {
    const coachKey = cleanText(body.coachKey)
    const verificationEmail = normalizeEmail(body.verificationEmail)
    const note = cleanText(body.note).slice(0, 500)
    if (!/^[A-Za-z0-9-]{1,80}$/.test(coachKey)) {
      return json({ error: '請先選擇要登記的公開教練身份。' }, { status: 400 })
    }
    if (!isValidEmail(verificationEmail)) {
      return json({ error: '請填寫這位教練實際登入網站的有效信箱。' }, { status: 400 })
    }

    const authLookup = await findAuthUserByEmail(verificationEmail)
    if (authLookup.error) {
      return json({ error: '目前無法確認登入帳號，未寫入教練登記。' }, { status: 503 })
    }
    const authUser = authLookup.user
    const { data: account, error } = await supabaseAdmin!.rpc('register_coach_account', {
      p_actor_id: auth.user.id,
      p_coach_key: coachKey,
      p_email: verificationEmail,
      p_profile_id: authUser?.id ?? null,
      p_email_confirmed: Boolean(authUser?.email_confirmed_at),
      p_note: note,
    })
    if (error) {
      const mapped = coachAccountActionError(error)
      return json({ error: mapped.error, code: error.code || 'COACH_ACCOUNT_OPERATION_FAILED' }, { status: mapped.status })
    }
    const status = account?.status === 'enabled' ? 'enabled' : 'pending'
    return json({
      account,
      message: status === 'enabled'
        ? '已登記並啟用教練帳號。'
        : authUser
          ? '已登記教練帳號；完成信箱驗證後即可啟用。'
          : '已登記教練信箱；待教練首次登入並完成信箱驗證後啟用。',
    })
  }

  if (body.action === 'set_coach_account_status') {
    const allowlistId = cleanText(body.allowlistId)
    const enabled = body.enabled === true
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(allowlistId)) {
      return json({ error: '教練帳號登記 ID 無效。' }, { status: 400 })
    }

    const { data: allowlist, error: allowlistError } = await supabaseAdmin!
      .from('coach_account_allowlist')
      .select('id, email, profile_id, status')
      .eq('id', allowlistId)
      .maybeSingle()
    if (allowlistError || !allowlist) {
      return json({ error: allowlistError?.message || '找不到這筆教練帳號登記。' }, { status: 404 })
    }

    const authLookup = enabled ? await findAuthUserByEmail(normalizeEmail(allowlist.email)) : { user: null, error: null }
    if (authLookup.error) {
      return json({ error: '目前無法確認登入帳號，未變更教練狀態。' }, { status: 503 })
    }
    const authUser = authLookup.user
    if (enabled && allowlist.profile_id && authUser && allowlist.profile_id !== authUser.id) {
      return json({ error: '這筆教練登記已綁定其他帳號，未套用啟用操作。' }, { status: 409 })
    }
    const { data: account, error } = await supabaseAdmin!.rpc('set_coach_account_status', {
      p_actor_id: auth.user.id,
      p_allowlist_id: allowlistId,
      p_enabled: enabled,
      p_profile_id: enabled ? authUser?.id ?? null : allowlist.profile_id ?? null,
      p_login_email: enabled ? authUser?.email ?? '' : '',
      p_email_confirmed: enabled ? Boolean(authUser?.email_confirmed_at) : false,
      p_reason: cleanText(body.reason).slice(0, 500),
    })
    if (error) {
      const mapped = coachAccountActionError(error)
      return json({ error: mapped.error, code: error.code || 'COACH_ACCOUNT_OPERATION_FAILED' }, { status: mapped.status })
    }
    return json({
      account,
      message: enabled ? '教練帳號已重新啟用；若尚未完成信箱驗證，會保持待啟用。' : '教練帳號已停用，之後登入不會自動恢復。',
    })
  }

  if (body.action === 'create_coach_invite') {
    return json({ error: '教練認證碼已取消，請改用登記信箱管理教練帳號。', code: 'COACH_CODE_RETIRED' }, { status: 410 })
  }

  if (body.action === 'set_coach_role') {
    return json({ error: '舊版教練角色操作已取消，請改用教練帳號登記／停用／啟用。', code: 'COACH_ROLE_ACTION_RETIRED' }, { status: 410 })
  }

  if (body.action === 'link_coach_public_profile') {
    const userId = cleanText(body.userId)
    const coachKey = cleanText(body.coachKey)
    if (!userId) return json({ error: '缺少使用者 ID。' }, { status: 400 })

    const { data: target, error: targetError } = await supabaseAdmin!
      .from('profiles')
      .select('id, role')
      .eq('id', userId)
      .single()
    if (targetError || !target) return json({ error: targetError?.message || '找不到使用者。' }, { status: 404 })
    if (!['coach', 'admin'].includes(target.role)) return json({ error: '請先授予這個帳號教練權限。' }, { status: 400 })

    if (coachKey) {
      const { data: publicProfile, error: publicProfileError } = await supabaseAdmin!
        .from('coach_public_profiles')
        .select('coach_key, owner_profile_id')
        .eq('coach_key', coachKey)
        .maybeSingle()
      if (publicProfileError || !publicProfile) {
        return json({ error: publicProfileError?.message || '找不到要連結的公開教練資料。' }, { status: 404 })
      }
      if (publicProfile.owner_profile_id && publicProfile.owner_profile_id !== userId) {
        return json({ error: '這份公開教練資料已經連結其他帳號，未套用這次變更。' }, { status: 409 })
      }
      const { data: existingLink, error: existingLinkError } = await supabaseAdmin!
        .from('coach_public_profiles')
        .select('coach_key')
        .eq('owner_profile_id', userId)
        .neq('coach_key', coachKey)
        .maybeSingle()
      if (existingLinkError) return json({ error: existingLinkError.message }, { status: 500 })
      if (existingLink) {
        return json({ error: '這個帳號已連結其他公開教練身份，請先解除原連結。' }, { status: 409 })
      }
    }

    const { error: clearOwnerError } = await supabaseAdmin!
      .from('coach_public_profiles')
      .update({ owner_profile_id: null })
      .eq('owner_profile_id', userId)
    if (clearOwnerError) return json({ error: clearOwnerError.message }, { status: 500 })

    if (coachKey) {
      const { data: linked, error: linkError } = await supabaseAdmin!
        .from('coach_public_profiles')
        .update({ owner_profile_id: userId })
        .eq('coach_key', coachKey)
        .is('owner_profile_id', null)
        .select('coach_key')
        .maybeSingle()
      if (linkError || !linked) return json({ error: linkError?.message || '這份公開教練資料剛剛已被其他帳號連結。' }, { status: 409 })
    }

    return json({ message: coachKey ? '教練帳號與公開資料已連結。' : '已解除公開教練資料連結。' })
  }

  if (body.action === 'resolve_attendance_anomaly') {
    const attendanceId = cleanText(body.attendanceId)
    const outcome = cleanText(body.outcome)
    const resolutionNote = cleanText(body.resolutionNote).slice(0, 1000)
    if (!attendanceId || !['supplement_paid', 'waived', 'reopen'].includes(outcome)) {
      return json({ error: '點名異常處理資料無效。' }, { status: 400 })
    }

    const { data: attendance, error: attendanceError } = await supabaseAdmin!
      .from('course_attendance_records')
      .select('id, enrollment_id, session_date, status')
      .eq('id', attendanceId)
      .single()
    if (attendanceError || !attendance) {
      return json({ error: attendanceError?.message || '找不到這筆點名資料。' }, { status: 404 })
    }

    const { data: enrollment, error: enrollmentError } = await supabaseAdmin!
      .from('signup_leads')
      .select('id, billing_start_session_date')
      .eq('id', attendance.enrollment_id)
      .eq('source', 'course_payment')
      .single()
    if (enrollmentError || !enrollment) {
      return json({ error: enrollmentError?.message || '找不到這筆課程報名。' }, { status: 404 })
    }
    if (attendance.status !== 'present' || !enrollment.billing_start_session_date || attendance.session_date >= enrollment.billing_start_session_date) {
      return json({ error: '這筆點名目前不構成計費起點異常。' }, { status: 409 })
    }

    if (outcome === 'reopen') {
      const { error } = await supabaseAdmin!
        .from('course_attendance_resolutions')
        .delete()
        .eq('attendance_id', attendanceId)
      if (error) return json({ error: error.message }, { status: 500 })
      return json({ message: '已重新開啟這筆計費異常。' })
    }

    const now = new Date().toISOString()
    const { error } = await supabaseAdmin!
      .from('course_attendance_resolutions')
      .upsert({
        attendance_id: attendanceId,
        enrollment_id: attendance.enrollment_id,
        outcome,
        note: resolutionNote,
        resolved_by: auth.user.id,
        resolved_at: now,
        updated_at: now,
      }, { onConflict: 'attendance_id' })
    if (error) return json({ error: error.message }, { status: 500 })

    return json({ message: outcome === 'supplement_paid' ? '已記錄補繳完成。' : '已記錄本次免除補繳。' })
  }

  if (body.action === 'delete_order') {
    const orderId = cleanText(body.orderId)
    const orderKind = cleanText(body.orderKind)

    if (!orderId || !['course', 'shop'].includes(orderKind)) {
      return json({ error: '訂單資料不完整。' }, { status: 400 })
    }

    if (orderKind === 'shop') {
      const { data: deleted, error } = await supabaseAdmin!.rpc('delete_shop_order_with_inventory', {
        p_order_id: orderId,
      })

      if (error) {
        const approved = /approved|核准/i.test(error.message)
        return json(
          { error: approved ? '已確認的商城訂單不能刪除。' : error.message || '刪除商城訂單失敗。' },
          { status: approved ? 409 : 500 }
        )
      }
      if (deleted !== true) {
        return json({ error: '找不到商城訂單。' }, { status: 404 })
      }

      return json({ message: '商城訂單已刪除；如有預留庫存，系統已自動歸還。' })
    }

    const { data: currentOrder, error: currentOrderError } = await supabaseAdmin!
      .from('signup_leads')
      .select('id, status')
      .eq('id', orderId)
      .eq('source', 'course_payment')
      .maybeSingle()

    if (currentOrderError) {
      return json({ error: currentOrderError.message }, { status: 500 })
    }
    if (!currentOrder) {
      return json({ error: '找不到課程報名訂單。' }, { status: 404 })
    }
    if (currentOrder.status === 'approved') {
      return json({ error: '已確認入帳的課程報名不能刪除。' }, { status: 409 })
    }

    const { data: cancelled, error } = await supabaseAdmin!
      .from('signup_leads')
      .update({ registration_status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('source', 'course_payment')
      .neq('status', 'approved')
      .select('id').maybeSingle()

    if (error) {
      return json({ error: error.message || '刪除課程報名失敗。' }, { status: 500 })
    }

    if (!cancelled) return json({ error: '已確認入帳的課程報名不能刪除。' }, { status: 409 })
    return json({ message: '報名已取消並釋出名額；原始報名、核帳及出席紀錄均已保留。' })
  }

  if (body.action === 'review_order') {
    const orderId = cleanText(body.orderId)
    const orderKind = cleanText(body.orderKind) || 'course'
    const requestedStatus = cleanText(body.status)
    const reviewNote = cleanText(body.reviewNote)

    if (!orderId) {
      return json({ error: '缺少訂單 ID。' }, { status: 400 })
    }

    if (orderKind === 'shop') {
      if (!['approved', 'rejected'].includes(requestedStatus)) {
        return json({ error: '商城訂單只能確認匯款入帳或標記為匯款資料需補充。' }, { status: 400 })
      }

      const finalReviewNote = reviewNote || (requestedStatus === 'approved'
        ? '已確認商城匯款入帳，請聯絡顧客安排跑班自取。'
        : '請聯絡顧客補充或重新確認匯款資料。')

      const { data: currentOrder, error: currentOrderError } = await supabaseAdmin!
        .from('shop_orders')
        .select('id, status, inventory_reserved')
        .eq('id', orderId)
        .single()

      if (currentOrderError || !currentOrder) {
        return json({ error: currentOrderError?.message || '找不到商城訂單。' }, { status: 404 })
      }

      if (requestedStatus === 'approved') {
        const { data: order, error } = await supabaseAdmin!
          .from('shop_orders')
          .update({
            status: 'approved',
            payment_method: 'bank_transfer',
            reviewed_at: new Date().toISOString(),
            review_note: finalReviewNote,
          })
          .eq('id', orderId)
          .select('*')
          .single()

        if (error || !order) {
          return json({ error: error?.message || '商城訂單更新失敗。' }, { status: 500 })
        }

        return json({ order, message: finalReviewNote })
      }

      const { data: order, error } = await supabaseAdmin!
        .from('shop_orders')
        .update({
          status: 'rejected',
          payment_method: 'bank_transfer',
          reviewed_at: new Date().toISOString(),
          review_note: finalReviewNote,
        })
        .eq('id', orderId)
        .select('*')
        .single()

      if (error || !order) {
        return json({ error: error?.message || '商城訂單更新失敗。' }, { status: 500 })
      }

      return json({ order, message: finalReviewNote })
    }

    if (requestedStatus === 'approved') {
      if (body.confirmReceipt !== true || !reviewNote || reviewNote.length > 1000) {
        return json({ error: '請先核實款項已實際入帳，並填寫 1 至 1000 字的核對依據。' }, { status: 400 })
      }
      // Use the same locked, capacity-checked transaction as finance. Never update status directly.
      const { data: order, error } = await supabaseAdmin!.rpc('approve_course_enrollment', {
        p_lead_id: orderId,
        p_review_note: `超級管理員人工確認入帳｜操作人：${auth.adminProfile.id}｜核對依據：${reviewNote}`,
      })
      if (error) {
        const full = error.message.includes('course capacity reached')
        return json({ error: full ? '本班名額已滿，未確認入帳；請先處理班級名額。' : '確認入帳未完成，請重新整理核對狀態後再試。' }, { status: full ? 409 : 400 })
      }
      return json({ order, message: '已確認課程匯款入帳，確認時間、操作人及核對依據已保存。' })
    }
    if (requestedStatus !== 'rejected') {
      return json({ error: '這裡只能將課程報名標記為「匯款資料需補充」。' }, { status: 400 })
    }

    return json({ error: '請從「補件通知與紀錄」填寫給學生的說明，內部備註不會寄給學生。' }, { status: 409 })
  }

  if (body.action === 'delete_product') {
    const productId = cleanText(body.productId)
    if (!productId) {
      return json({ error: '缺少商品 ID。' }, { status: 400 })
    }

    const { data: currentProduct, error: currentProductError } = await supabaseAdmin!
      .from('shop_products')
      .select('id, name')
      .eq('id', productId)
      .is('deleted_at', null)
      .maybeSingle()

    if (currentProductError) {
      return json({ error: currentProductError.message || '讀取商品失敗。' }, { status: 500 })
    }
    if (!currentProduct) {
      return json({ error: '找不到商品，或商品已經刪除。' }, { status: 404 })
    }

    const { data: deletedProduct, error } = await supabaseAdmin!
      .from('shop_products')
      .update({
        active: false,
        deleted_at: new Date().toISOString(),
        deleted_by: auth.adminProfile.id,
      })
      .eq('id', productId)
      .is('deleted_at', null)
      .select('id')
      .maybeSingle()

    if (error) {
      return json({ error: error.message || '刪除商品失敗。' }, { status: 500 })
    }
    if (!deletedProduct) {
      return json({ error: '商品已被其他管理員刪除，請重新整理。' }, { status: 409 })
    }

    return json({
      product: deletedProduct,
      message: `商品「${currentProduct.name}」已刪除；既有訂單記錄與刪除紀錄仍會保留。`,
    })
  }

  if (body.action === 'update_product') {
    const sizes = [...new Set(commaSeparated(body.sizes))]
    const inventoryError = sizeStockError(body.stockBySize, sizes)
    if (inventoryError) return json({ error: inventoryError }, { status: 400 })
    const productId = cleanText(body.productId)
    const name = cleanText(body.name).slice(0, 180)
    const category = cleanText(body.category).slice(0, 100)
    const image = cleanText(body.image)
    const video = cleanText(body.video)
    const stockQuantity = Number(body.stockQuantity)
    const price = Number(body.price)
    const active = body.active === true
    const summary = cleanText(body.summary).slice(0, 500)
    const description = cleanText(body.description).slice(0, 5000)
    const externalUrl = cleanText(body.externalUrl)
    const rawGallery = Array.isArray(body.gallery) ? body.gallery : []
    const gallery = cleanGallery(rawGallery)
    const specifications = cleanSpecifications(body.specifications)
    const rawVariants = Array.isArray(body.variants) ? body.variants : []
    const variants = cleanProductVariants(rawVariants)

    if (!productId || !name || !category || !image) {
      return json({ error: '請完整填寫商品名稱、分類與主圖。' }, { status: 400 })
    }
    if (!isSafePublicUrl(image) || !isSafeProductMedia(image)) {
      return json({ error: '商品圖片網址無效。' }, { status: 400 })
    }
    if (video && (!isSafePublicUrl(video) || !isSafeProductMedia(video))) {
      return json({ error: '商品影片網址無效。' }, { status: 400 })
    }
    if (gallery.length !== rawGallery.length) {
      return json({ error: '商品詳情圖片網址無效。' }, { status: 400 })
    }
    if (externalUrl && !isSafePublicUrl(externalUrl)) {
      return json({ error: '商品官方連結網址無效。' }, { status: 400 })
    }
    if (variants.length !== rawVariants.length || rawVariants.length > 20) {
      return json({ error: '請完整填寫每一個商品款式、款式主圖與有效的詳情圖片。' }, { status: 400 })
    }

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1_000_000) {
      return json({ error: '庫存數量必須是 0 或正整數。' }, { status: 400 })
    }

    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      return json({ error: '商品售價必須是有效的新台幣整數金額。' }, { status: 400 })
    }

    const { data: product, error } = await supabaseAdmin!
      .from('shop_products')
      .update({
        name,
        category,
        stock_quantity: stockQuantity,
        ...(body.stockBySize !== undefined ? { stock_by_size: body.stockBySize } : {}),
        ...(typeof body.isPreorder === 'boolean' ? { is_preorder: body.isPreorder } : {}),
        price,
        price_label: price > 0 ? `NT$${Math.round(price / 100)}` : '洽詢售價',
        image,
        video,
        tags: commaSeparated(body.tags),
        summary,
        description,
        gallery,
        highlights: lineSeparated(body.highlights),
        specifications,
        usage_notes: lineSeparated(body.usageNotes),
        external_url: externalUrl,
        sizes,
        variants,
        active,
      })
      .eq('id', productId)
      .is('deleted_at', null)
      .select('*')
      .single()

    if (error || !product) {
      return json({ error: error?.message || '更新商品失敗。' }, { status: 500 })
    }

    return json({ product, message: '商品內容、圖片、影片、售價與庫存已更新。' })
  }

  if (body.action === 'create_product') {
    const sizes = [...new Set(commaSeparated(body.sizes))]
    const inventoryError = sizeStockError(body.stockBySize, sizes)
    if (inventoryError) return json({ error: inventoryError }, { status: 400 })
    const name = cleanText(body.name).slice(0, 180)
    const category = cleanText(body.category).slice(0, 100)
    const image = cleanText(body.image)
    const video = cleanText(body.video)
    const stockQuantity = Number(body.stockQuantity)
    const price = Number(body.price)
    const active = body.active === true
    const summary = cleanText(body.summary).slice(0, 500)
    const description = cleanText(body.description).slice(0, 5000)
    const externalUrl = cleanText(body.externalUrl)
    const rawGallery = Array.isArray(body.gallery) ? body.gallery : []
    const gallery = cleanGallery(rawGallery)
    const specifications = cleanSpecifications(body.specifications)
    const rawVariants = Array.isArray(body.variants) ? body.variants : []
    const variants = cleanProductVariants(rawVariants)

    if (!name || !category || !image) {
      return json({ error: '請填寫商品名稱、分類並上傳主圖。' }, { status: 400 })
    }
    if (!isSafePublicUrl(image) || !isSafeProductMedia(image)) {
      return json({ error: '商品圖片網址無效。' }, { status: 400 })
    }
    if (video && (!isSafePublicUrl(video) || !isSafeProductMedia(video))) {
      return json({ error: '商品影片網址無效。' }, { status: 400 })
    }
    if (gallery.length !== rawGallery.length) {
      return json({ error: '商品詳情圖片網址無效。' }, { status: 400 })
    }
    if (variants.length !== rawVariants.length || rawVariants.length > 20) {
      return json({ error: '請完整填寫每一個商品款式、款式主圖與有效的詳情圖片。' }, { status: 400 })
    }
    if (externalUrl && !isSafePublicUrl(externalUrl)) {
      return json({ error: '商品官方連結網址無效。' }, { status: 400 })
    }
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1_000_000) {
      return json({ error: '庫存數量必須是有效整數。' }, { status: 400 })
    }
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      return json({ error: '商品售價必須是有效的新台幣整數金額。' }, { status: 400 })
    }

    const { data: product, error } = await supabaseAdmin!
      .from('shop_products')
      .insert({
        id: `product-${randomUUID()}`,
        name,
        category,
        price,
        price_label: price > 0 ? `NT$${Math.round(price / 100)}` : '洽詢售價',
        image,
        video,
        rating: 5,
        reviews: 0,
        tags: commaSeparated(body.tags),
        summary,
        description,
        gallery,
        highlights: lineSeparated(body.highlights),
        specifications,
        usage_notes: lineSeparated(body.usageNotes),
        external_url: externalUrl,
        variants,
        sizes,
        stock_quantity: stockQuantity,
        stock_by_size: body.stockBySize ?? null,
        is_preorder: body.isPreorder === true,
        active,
      })
      .select('*')
      .single()

    if (error || !product) {
      return json({ error: error?.message || '新增商品失敗。' }, { status: 500 })
    }

    return json({ product, message: '商品已建立並加入商城管理。' })
  }

  if (body.action === 'save_coach_public_profile') {
    const coachKey = cleanText(body.coachKey)
    if (!/^[A-Za-z0-9-]{1,80}$/.test(coachKey)) {
      return json({ error: '教練資料識別碼無效。' }, { status: 400 })
    }
    const value = normalizeAdminCoachProfile(body.value)
    if (!value) {
      return json({ error: '請填寫教練姓名，並確認照片網址格式正確。' }, { status: 400 })
    }

    const { data: profile, error } = await supabaseAdmin!
      .from('coach_public_profiles')
      .upsert({ coach_key: coachKey, ...value }, { onConflict: 'coach_key' })
      .select('coach_key')
      .single()
    if (error || !profile) {
      return json({ error: error?.message || '教練公開資料儲存失敗。' }, { status: 500 })
    }
    revalidateTag('site-content')
    return json({ profile, message: '團隊陣容資料已更新並發布。' })
  }

  if (body.action === 'save_site_content' || body.action === 'save_site_contents') {
    const entries = 'entries' in body ? body.entries : 'section' in body ? [{ section: body.section, value: body.value }] : undefined
    if (!Array.isArray(entries) || !entries.length || entries.length > 14 || entries.some((entry) => !entry || typeof entry !== 'object') || new Set(entries.map((entry) => entry.section)).size !== entries.length) return json({ error: '內容區塊清單無效。' }, { status: 400 })
    const rows: Array<{ key: string; value: unknown; updated_by: string }> = []
    for (const entry of entries) {
      const section = cleanText(entry.section)
      let value: unknown

      if (section === 'hero_slides') {
        const normalized = normalizeHeroSlides(entry.value)
        if (!Array.isArray(entry.value) || normalized.length !== entry.value.length) {
          return json({ error: '輪播圖片資料不完整，請重新選擇圖片。' }, { status: 400 })
        }
        value = normalized
      } else if (section === 'home_activities') {
        const normalized = normalizeActivities(entry.value)
        if (!Array.isArray(entry.value) || normalized.length !== entry.value.length) {
          return json({ error: '請填寫每一則活動的名稱與說明；連結可留空，填寫時請使用有效的網址。' }, { status: 400 })
        }
        value = normalized
      } else if (section === 'seasonal_update') {
        const normalized = normalizeSeasonalUpdate(entry.value)
        if (normalized.active && (!normalized.title || !normalized.summary)) {
          return json({ error: '顯示季度資訊前，請先填寫標題與摘要。' }, { status: 400 })
        }
        value = normalized
      } else if (section === 'course_overrides') {
        const validSlugs = new Set(allCourses.map((course) => course.slug))
        value = Object.fromEntries(
          Object.entries(normalizeCourseOverrides(entry.value)).filter(([slug]) => validSlugs.has(slug))
        )
      } else if (section === 'brand_content') {
        value = normalizeBrandContent(entry.value)
      } else if (section === 'home_content') {
        value = normalizeHomeContent(entry.value)
      } else if (section === 'about_content') {
        value = normalizeAboutContent(entry.value)
      } else if (section === 'courses_page_content') {
        value = normalizeCoursesPageContent(entry.value)
      } else if (section === 'testimonials_content') {
        value = normalizeTestimonialsContent(entry.value)
      } else if (section === 'team_content') {
        value = normalizeTeamContent(entry.value)
      } else if (section === 'achievements_content') {
        value = normalizeAchievementsContent(entry.value)
      } else if (section === 'anniversary_content') {
        value = normalizeAnniversaryContent(entry.value)
      } else if (section === 'page_media') {
        value = normalizePageMedia(entry.value)
      } else {
        return json({ error: '網站內容區塊無效。' }, { status: 400 })
      }

      rows.push({ key: section, value, updated_by: auth.user.id })
    }

    const { data: content, error } = await supabaseAdmin!
      .from('site_content')
      .upsert(rows, { onConflict: 'key' })
      .select('key, value, updated_at')

    if (error || !content) {
      return json({ error: error?.message || '網站內容儲存失敗。' }, { status: 500 })
    }

    revalidateTag('site-content')
    if (rows.some((row) => row.key === 'hero_slides')) revalidateTag('home-hero-slides')

    const { data: contentRows, error: contentRowsError } = await supabaseAdmin!
      .from('site_content')
      .select('key, value')
      .in('key', ['hero_slides', 'home_activities', 'seasonal_update', 'course_overrides', 'brand_content', 'home_content', 'about_content', 'courses_page_content', 'testimonials_content', 'team_content', 'achievements_content', 'anniversary_content', 'page_media'])

    if (contentRowsError) {
      return json({ error: contentRowsError.message || '內容已儲存，但重新讀取失敗。' }, { status: 500 })
    }

    const { data: coachRows, error: coachRowsError } = await supabaseAdmin!
      .from('coach_public_profiles')
      .select('*')
    if (coachRowsError) {
      return json({ error: coachRowsError.message || '內容已儲存，但教練資料重新讀取失敗。' }, { status: 500 })
    }

    const seasons = await getCourseSeasons()
    const publicCoachProfiles = coachPublicProfilesFromRows(coachRows as CoachPublicProfileRow[] | null)
    const siteContent = {
      ...applyCourseSeasonToContent(
        siteContentFromRows(contentRows),
        seasons.find((season) => season.isCurrent) ?? null
      ),
      coachProfiles: publicCoachProfiles,
    }
    const courses = applyCourseOverrides(siteContent.courseOverrides, { includeInactive: true, coachProfiles: publicCoachProfiles }).map((course) => ({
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
    }))

    return json({ content, siteContent, courses, message: '網站內容已儲存並同步發布。' })
  }

  if (body.action === 'create_payment_account') {
    const label = cleanText(body.label)
    const accountName = cleanText(body.accountName)
    const bankName = cleanText(body.bankName)
    const bankCode = cleanText(body.bankCode)
    const accountNumber = cleanText(body.accountNumber)
    const weight = Number(body.weight ?? 1)

    if (!label || !accountName || !bankName || !accountNumber) {
      return json({ error: '請填寫通道名稱、戶名、銀行名稱和收款帳號。' }, { status: 400 })
    }

    if (!Number.isInteger(weight) || weight < 1) {
      return json({ error: '權重必須是正整數。' }, { status: 400 })
    }

    const { data: account, error } = await supabaseAdmin!
      .from('shop_payment_accounts')
      .insert({
        label,
        account_name: accountName,
        bank_name: bankName,
        bank_code: bankCode,
        account_number: accountNumber,
        weight,
        active: true,
      })
      .select('*')
      .single()

    if (error || !account) {
      return json({ error: error?.message || '新增收款帳戶失敗。' }, { status: 500 })
    }

    return json({ account, message: '收款帳戶已新增。' })
  }

  if (body.action === 'toggle_payment_account') {
    const accountId = cleanText(body.accountId)
    const active = body.active === true

    if (!accountId) {
      return json({ error: '缺少收款帳戶 ID。' }, { status: 400 })
    }

    const { data: account, error } = await supabaseAdmin!
      .from('shop_payment_accounts')
      .update({ active })
      .eq('id', accountId)
      .select('*')
      .single()

    if (error || !account) {
      return json({ error: error?.message || '更新收款帳戶失敗。' }, { status: 500 })
    }

    return json({ account, message: active ? '收款帳戶已啟用。' : '收款帳戶已停用。' })
  }

  if (body.action === 'bind_student') {
    return json({ error: '正式教練關聯由已入帳班級自動產生；請在季度管理調整班級任課教練。' }, { status: 410 })
  }

  if (body.action === 'unbind_student') return json({ error: '請依實際報名、退費或班級設定調整正式資格，不能單獨解除教練關聯。' }, { status: 410 })
  return json({ error: '未知的管理員操作。' }, { status: 400 })
}
