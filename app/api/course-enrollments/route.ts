import { registrationQuestionAnswer } from '@/lib/course-registration-question'
import { SEAT_HOLDING_STATUSES, courseSeatAvailability } from '@/lib/course-capacity'
import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { COURSE_CAPACITY, courseEnrollmentPayload } from '@/lib/course-registration'
import {
  invoiceDeliveryOptions,
  type DirectCourseRegistration,
} from '@/lib/course-registration-form'
import { resolveEnrollmentCourse } from '@/lib/managed-courses-server'
import { calculateCourseRegistrationQuote, getCoursePricingOptions } from '@/lib/course-pricing'
import { createCourseQuoteToken, verifyCourseQuoteToken } from '@/lib/course-pricing-token'
import { transitionRemittanceStatus } from '@/lib/payment-workflow'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { getReturningStudent } from '@/lib/returning-student'
import { coachPublicProfilesFromRows, defaultCoachPublicProfiles, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import {
  isMissingRegistrationChannelColumn,
  parseNewStudentRegistrationChannel,
  registrationChannelCoachOptions,
} from '@/lib/registration-channel'
import {
  COURSE_TERMS_VERSION,
  INVOICE_NOTICE_VERSION,
  PRIVACY_POLICY_VERSION,
  REFUND_POLICY_VERSION,
} from '@/lib/legal-content'

async function getVerifiedReferrer(referrer: string, applicantEmail: string) {
  const email = referrer.trim().toLowerCase()
  if (!email || email === applicantEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { email, verified: false }
  }

  const [legacyResult, approvedResult] = await Promise.all([
    supabaseAdmin!
      .from('legacy_students')
      .select('email')
      .eq('email', email)
      .maybeSingle(),
    supabaseAdmin!
      .from('signup_leads')
      .select('id')
      .eq('source', 'course_payment')
      .eq('email', email)
      .eq('status', 'approved')
      .limit(1)
      .maybeSingle(),
  ])

  if (legacyResult.error || approvedResult.error) {
    throw legacyResult.error || approvedResult.error
  }
  return { email, verified: Boolean(legacyResult.data || approvedResult.data) }
}

function cleanText(value: unknown, maxLength = 1000) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function containsSensitiveLongNumber(value: string) {
  return /\d{10,}/.test(value.replace(/\s+/g, ''))
}

async function loadPublishedRegistrationCoaches() {
  const fallback = registrationChannelCoachOptions(Object.values(defaultCoachPublicProfiles))
  if (!supabaseAdmin) return fallback
  const { data, error } = await supabaseAdmin.from('coach_public_profiles').select('coach_key, display_name, published, profile_initialized')
  if (error || !data) return fallback
  return registrationChannelCoachOptions(Object.values(coachPublicProfilesFromRows(data as CoachPublicProfileRow[])))
}

export const dynamic = 'force-dynamic'

const privateNoStoreHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: privateNoStoreHeaders })
}

export async function GET(request: NextRequest) {
  if (!supabaseAdmin) {
    return privateJson({ error: 'Supabase 尚未設定。' }, 500)
  }

  const { searchParams } = new URL(request.url)
  const courseSlug = cleanText(searchParams.get('courseSlug'), 120)
  const seasonCode = cleanText(searchParams.get('season'), 20)
  const resolved = await resolveEnrollmentCourse(courseSlug, seasonCode)
  if (!resolved) {
    return privateJson({ error: seasonCode ? '找不到這個可插班的課程。' : '找不到這個課程。' }, 404)
  }
  const { season: currentSeason } = resolved

  const [paidResult, pendingReviewResult, registeredResult] = await Promise.all([
    supabaseAdmin
      .from('signup_leads')
      .select('id', { count: 'exact', head: true })
      .eq('source', 'course_payment')
      .eq('season_id', currentSeason.id)
      .eq('course_slug', courseSlug)
      .eq('status', 'approved'),
    supabaseAdmin
      .from('signup_leads')
      .select('id', { count: 'exact', head: true })
      .eq('source', 'course_payment')
      .eq('season_id', currentSeason.id)
      .eq('course_slug', courseSlug)
      .eq('status', 'pending_review'),
    supabaseAdmin.from('signup_leads').select('id', { count: 'exact', head: true })
      .eq('source', 'course_payment').eq('season_id', currentSeason.id).eq('course_slug', courseSlug)
      .in('status', [...SEAT_HOLDING_STATUSES]).eq('registration_status', 'active'),
  ])

  if (paidResult.error || pendingReviewResult.error || registeredResult.error) {
    return privateJson({ error: paidResult.error?.message || pendingReviewResult.error?.message || registeredResult.error?.message }, 500)
  }

  const capacity = currentSeason.courseCapacities[courseSlug] ?? COURSE_CAPACITY
  const paidCount = paidResult.count ?? 0
  const availability = {
    courseSlug,
    capacity,
    paidCount,
    pendingReviewCount: pendingReviewResult.count ?? 0,
    ...courseSeatAvailability(capacity, registeredResult.count ?? 0),
  }
  let pricingOptions
  try {
    pricingOptions = getCoursePricingOptions(currentSeason.courseBillingConfigs[courseSlug])
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : '課次設定讀取失敗。' }, 400)
  }

  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user?.email) {
    return privateJson({ availability, pricingOptions, enrollment: null, legacyStudent: null })
  }

  const email = user.email.trim().toLowerCase()
  const [enrollmentResult, legacyResult] = await Promise.all([
    supabaseAdmin
      .from('signup_leads')
      .select('id, course_slug, preferred_course, status, amount_text, billing_start_session_date, prior_attendance_claimed, attendance_verification_status, transfer_last_five, student_review_message, created_at, payment_submitted_at')
      .eq('source', 'course_payment')
      .eq('season_id', currentSeason.id)
      .eq('course_slug', courseSlug)
      .eq('email', email)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    getReturningStudent(email, currentSeason.id),
  ])

  if (enrollmentResult.error || legacyResult.error) {
    return privateJson({ error: enrollmentResult.error?.message || legacyResult.error?.message }, 500)
  }

  return privateJson({
    availability,
    pricingOptions,
    enrollment: enrollmentResult.data ? courseEnrollmentPayload(enrollmentResult.data) : null,
    legacyStudent: {
      matched: Boolean(legacyResult.data),
      name: cleanText(legacyResult.data?.name, 200),
    },
  })
}

export async function POST(request: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500 })
  }

  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user?.email) {
    return NextResponse.json({ error: '請先登入後再提交課程報名。' }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as {
    intent?: string
    courseSlug?: string
    season?: string
    registration?: Partial<DirectCourseRegistration>
    referrer?: string
    registrationChannel?: string
    billingStartSessionDate?: string
    priorAttendanceClaimed?: boolean
  }
  const intent = cleanText(body.intent, 80)
  const courseSlug = cleanText(body.courseSlug, 120)
  const seasonCode = cleanText(body.season, 20)
  const resolved = await resolveEnrollmentCourse(courseSlug, seasonCode)
  if (!resolved) {
    return NextResponse.json({ error: '無法確認這筆課程報名。' }, { status: 400 })
  }
  const { course, season: currentSeason } = resolved

  const email = user.email.trim().toLowerCase()
  if (intent === 'course_pricing_quote') {
    const returningResult = await getReturningStudent(email, currentSeason.id)
    if (returningResult.error) {
      return NextResponse.json({ error: returningResult.error.message }, { status: 500 })
    }

    try {
      const isReturning = Boolean(returningResult.data)
      const channel = cleanText(body.registrationChannel, 80)
      const quoteReferrer = isReturning
        ? ''
        : channel
          ? (channel === 'returning_student_referral' ? cleanText(body.referrer, 200) : '')
          : cleanText(body.referrer, 200)
      const referrer = await getVerifiedReferrer(quoteReferrer, email)
      const quote = calculateCourseRegistrationQuote({
        config: currentSeason.courseBillingConfigs[courseSlug],
        isReturning,
        referrerProvided: Boolean(referrer.email),
        referrerVerified: referrer.verified,
        billingStartSessionDate: cleanText(body.billingStartSessionDate, 10),
        priorAttendanceClaimed: body.priorAttendanceClaimed === true,
      })
      const quoteToken = createCourseQuoteToken({
        version: 1,
        email,
        courseSlug,
        seasonId: currentSeason.id,
        referrer: referrer.email,
        quote,
      })

      return NextResponse.json({ pricingQuote: quote, quoteToken })
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : '課程費用計算失敗。' }, { status: 400 })
    }
  }

  if (intent !== 'direct_site_registration') {
    return NextResponse.json({ error: '無法確認這筆課程報名。' }, { status: 400 })
  }

  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount?.previewOnly) {
    const enrollment = { id: `sandbox-enrollment-${Date.now()}`, course_slug: courseSlug, preferred_course: course.name, status: 'pending_transfer', created_at: new Date().toISOString() }
    await updateIsolatedTestState(testAccount, (state) => ({
      ...state,
      sandboxEnrollments: [...(Array.isArray(state.sandboxEnrollments) ? state.sandboxEnrollments : []), enrollment].slice(-20),
    }))
    return NextResponse.json({ enrollment, isolatedTest: true, message: '這次報名只留在預覽沙盒，沒有寫入正式名單。' })
  }

  const { data: activeLead, error: activeLeadError } = await supabaseAdmin
    .from('signup_leads')
    .select('id, course_slug, preferred_course, status, amount_text, billing_start_session_date, prior_attendance_claimed, attendance_verification_status, transfer_last_five, student_review_message, created_at, payment_submitted_at')
    .eq('source', 'course_payment')
    .eq('season_id', currentSeason.id)
    .eq('course_slug', courseSlug)
    .eq('email', email)
    .in('status', ['pending_transfer', 'pending_review', 'rejected', 'approved']).eq('registration_status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (activeLeadError) {
    return NextResponse.json({ error: activeLeadError.message }, { status: 500 })
  }
  if (activeLead) {
    return NextResponse.json({ enrollment: courseEnrollmentPayload(activeLead), duplicate: true })
  }

  const { count: registeredCount, error: registeredCountError } = await supabaseAdmin
    .from('signup_leads')
    .select('id', { count: 'exact', head: true })
    .eq('source', 'course_payment')
    .eq('season_id', currentSeason.id)
    .eq('course_slug', courseSlug)
    .in('status', [...SEAT_HOLDING_STATUSES]).eq('registration_status', 'active')

  if (registeredCountError) {
    return NextResponse.json({ error: registeredCountError.message }, { status: 500 })
  }
  const courseCapacity = currentSeason.courseCapacities[courseSlug] ?? COURSE_CAPACITY
  if ((registeredCount ?? 0) >= courseCapacity) {
    return NextResponse.json({ error: '本班目前已額滿，暫時無法建立新的報名記錄。' }, { status: 409 })
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('phone')
    .eq('id', user.id)
    .maybeSingle()

  const formSubmittedAt = new Date().toISOString()

  if (intent === 'direct_site_registration') {
    const registration = body.registration ?? {}
    const returningResult = await getReturningStudent(email, currentSeason.id)
    if (returningResult.error) {
      return NextResponse.json({ error: returningResult.error.message }, { status: 500 })
    }
    const studentType = returningResult.data ? 'returning' : 'new'
    const studentName = cleanText(registration.studentName, 200) || cleanText(returningResult.data?.name, 200)
    const phone = cleanText(registration.phone, 80)
    const lineId = cleanText(registration.lineId, 120)
    const emergencyContactName = cleanText(registration.emergencyContactName, 200)
    const emergencyContactPhone = cleanText(registration.emergencyContactPhone, 80)
    let channelRecord = {
      channel: '' as string,
      coachKey: '',
      coachName: '',
      referrerEmail: '',
    }
    if (studentType === 'new') {
      try {
        const coaches = await loadPublishedRegistrationCoaches()
        channelRecord = parseNewStudentRegistrationChannel({
          registrationChannel: registration.registrationChannel,
          registrationChannelCoachKey: registration.registrationChannelCoachKey,
          registrationChannelCoachName: registration.registrationChannelCoachName,
          referrer: registration.referrer,
        }, coaches)
      } catch (cause) {
        return NextResponse.json({ error: cause instanceof Error ? cause.message : '請選擇報名渠道。' }, { status: 400 })
      }
    }
    const referrer = studentType === 'new' ? channelRecord.referrerEmail : ''
    const recentChallenge = cleanText(registration.recentChallenge, 1500)
    const recentGoal = cleanText(registration.recentGoal, 1500)
    const injuryHistory = cleanText(registration.injuryHistory, 1500)
    const runningStatus = cleanText(registration.runningStatus, 1500)
    const billingStartSessionDate = cleanText(registration.billingStartSessionDate, 10)
    const priorAttendanceClaimed = registration.priorAttendanceClaimed === true
    const quoteToken = cleanText(registration.quoteToken, 12_000)
    const transferLastFive = cleanText(registration.transferLastFive, 5)
    const invoiceDelivery = cleanText(registration.invoiceDelivery, 120)
    const invoiceDetail = cleanText(registration.invoiceDetail, 320)
    let questionAnswer
    try { questionAnswer = registrationQuestionAnswer(currentSeason.courseOverrides[courseSlug]?.registrationQuestion, registration.registrationAnswer, registration.registrationQuestionVersion) }
    catch (cause) { return NextResponse.json({ error: cause instanceof Error ? cause.message : '報名選項無效。' }, { status: 400 }) }
    const notes = cleanText(registration.notes, 1000)
    const taxInvoiceInfo = cleanText(registration.taxInvoiceInfo, 300)

    if (!studentType || !studentName || !emergencyContactName || !emergencyContactPhone) {
      return NextResponse.json({ error: '請完成學員與緊急聯絡人資料。' }, { status: 400 })
    }
    if (
      studentType === 'new' &&
      (!phone || !lineId || !recentChallenge || !recentGoal || !injuryHistory || !runningStatus)
    ) {
      return NextResponse.json({ error: '請完成所有新生必填資料。' }, { status: 400 })
    }
    const tokenPayload = quoteToken ? verifyCourseQuoteToken(quoteToken) : null
    const normalizedReferrer = referrer.toLowerCase()
    if (
      !tokenPayload ||
      tokenPayload.email !== email ||
      tokenPayload.courseSlug !== courseSlug ||
      tokenPayload.seasonId !== currentSeason.id ||
      tokenPayload.referrer !== normalizedReferrer ||
      tokenPayload.quote.studentType !== studentType ||
      (studentType === 'new' && Boolean(normalizedReferrer) && tokenPayload.quote.referrerStatus === 'not_applicable') ||
      tokenPayload.quote.billingStartSessionDate !== billingStartSessionDate ||
      tokenPayload.quote.priorAttendanceClaimed !== priorAttendanceClaimed
    ) {
      return NextResponse.json({ error: '課程費用驗證失敗，請返回匯款步驟重新計算。' }, { status: 409 })
    }
    if (new Date(tokenPayload.quote.lockedUntil).getTime() <= Date.now()) {
      return NextResponse.json({ error: '課程報價已超過保留時間，請返回匯款步驟重新計算。' }, { status: 409 })
    }
    if (!/^\d{5}$/.test(transferLastFive)) {
      return NextResponse.json({ error: '請填寫正確的匯款帳號後五碼。' }, { status: 400 })
    }
    if (!invoiceDeliveryOptions.includes(invoiceDelivery as (typeof invoiceDeliveryOptions)[number]) || !invoiceDetail) {
      return NextResponse.json({ error: '請完成電子發票資料。' }, { status: 400 })
    }
    if (!registration.coachSubstituteConsent || !registration.rulesConsent || !registration.finalConsent) {
      return NextResponse.json({ error: '請閱讀並同意課程規範後再送出。' }, { status: 400 })
    }
    if (containsSensitiveLongNumber(notes)) {
      return NextResponse.json({ error: '備註中請勿填寫完整帳號、信用卡號或身分證號。' }, { status: 400 })
    }

    const runningExperience = [
      recentChallenge ? `近期挑戰：${recentChallenge}` : '',
      runningStatus ? `跑步近況：${runningStatus}` : '',
      injuryHistory ? `病史或運動傷害：${injuryHistory}` : '',
    ].filter(Boolean).join('\n')

    const enrollmentPayload = {
      provider: 'website_direct_form',
      registrationQuestionAnswer: questionAnswer,
      studentType,
      enrollmentTiming: tokenPayload.quote.enrollmentTiming,
      legacyStudentMatched: Boolean(returningResult.data),
      lineId,
      emergencyContactName,
      emergencyContactPhone,
      referrer,
      registrationChannel: channelRecord.channel || null,
      registrationChannelCoachKey: channelRecord.coachKey || null,
      registrationChannelCoachName: channelRecord.coachName || null,
      referrerVerified: tokenPayload.quote.referrerStatus === 'verified',
      pricing: tokenPayload.quote,
      billingStartSessionDate: tokenPayload.quote.billingStartSessionDate,
      billingStartSessionNumber: tokenPayload.quote.billingStartSessionNumber,
      priorAttendanceClaimed: tokenPayload.quote.priorAttendanceClaimed,
      recentChallenge,
      recentGoal,
      injuryHistory,
      runningStatus,
      invoiceDelivery,
      invoiceDetail,
      taxInvoiceInfo,
      agreements: {
        coachSubstituteConsent: true,
        rulesConsent: true,
        finalConsent: true,
        agreedAt: formSubmittedAt,
        courseTermsVersion: COURSE_TERMS_VERSION,
        refundPolicyVersion: REFUND_POLICY_VERSION,
        privacyPolicyVersion: PRIVACY_POLICY_VERSION,
        invoiceNoticeVersion: INVOICE_NOTICE_VERSION,
      },
    }

    const enrollmentRow = {
      source: 'course_payment',
      name: studentName,
      phone: phone || cleanText(profile?.phone, 80),
      email,
      preferred_course: course.name,
      course_slug: course.slug,
      season_id: currentSeason.id,
      course_season_course_id: currentSeason.courseOfferingIds[course.slug] ?? null,
      course_capacity: courseCapacity,
      registration_identity: studentType,
      enrollment_timing: tokenPayload.quote.enrollmentTiming,
      calculated_amount: tokenPayload.quote.amount,
      pricing_snapshot: tokenPayload.quote,
      price_locked_until: tokenPayload.quote.lockedUntil,
      billing_start_session_date: tokenPayload.quote.billingStartSessionDate,
      prior_attendance_claimed: tokenPayload.quote.priorAttendanceClaimed,
      attendance_verification_status: tokenPayload.quote.attendanceVerificationStatus,
      running_experience: runningExperience,
      goal: recentGoal,
      amount_text: tokenPayload.quote.amountText,
      notes,
      transfer_last_five: transferLastFive,
      status: transitionRemittanceStatus('pending_transfer', 'report_transfer'),
      form_submitted_at: formSubmittedAt,
      payment_submitted_at: formSubmittedAt,
      payload: enrollmentPayload,
    }

    const insertEnrollment = (includeChannelColumns: boolean) => supabaseAdmin!
      .from('signup_leads')
      .insert((includeChannelColumns ? {
        ...enrollmentRow,
        registration_channel: channelRecord.channel || null,
        registration_channel_coach_key: channelRecord.coachKey || null,
        registration_channel_coach_name: channelRecord.coachName || null,
      } : enrollmentRow) as typeof enrollmentRow)
      .select('id, course_slug, preferred_course, status, amount_text, billing_start_session_date, prior_attendance_claimed, attendance_verification_status, transfer_last_five, student_review_message, created_at, payment_submitted_at')
      .single()

    let { data, error } = await insertEnrollment(true)
    if (error && isMissingRegistrationChannelColumn(error)) {
      ;({ data, error } = await insertEnrollment(false))
    }

    if (error || !data) {
      return NextResponse.json({ error: error?.message || '建立網站報名記錄失敗。' }, { status: 500 })
    }

    const { data: enrolledProfile } = await supabaseAdmin.from('profiles').select('id').ilike('email', email).maybeSingle()
    if (enrolledProfile?.id) {
      await awardProfileBadge(enrolledProfile.id, 'first-course', `完成 ${data.preferred_course || '課程'} 報名`)
    }

    revalidateTag('site-content')
    return NextResponse.json({ enrollment: courseEnrollmentPayload(data) }, { status: 201 })
  }

  return NextResponse.json({ error: '請使用網站課程報名表。' }, { status: 400 })
}

export async function PATCH(request: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500 })
  }

  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user?.email) {
    return NextResponse.json({ error: '請先登入後再提交匯款資料。' }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as {
    leadId?: string
    transferLastFive?: string
    notes?: string
  }
  const leadId = cleanText(body.leadId, 80)
  const transferLastFive = cleanText(body.transferLastFive, 5)
  const notes = cleanText(body.notes, 1000)
  const archiveError = await archivedSeasonResponse({ enrollmentId: leadId })
  if (archiveError) return archiveError

  if (!leadId || !/^\d{5}$/.test(transferLastFive)) {
    return NextResponse.json({ error: '請填寫正確的銀行帳號後五碼。' }, { status: 400 })
  }
  if (containsSensitiveLongNumber(notes)) {
    return NextResponse.json({ error: '備註中請勿填寫完整帳號、信用卡號或身分證號。' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('signup_leads')
    .update({
      transfer_last_five: transferLastFive,
      notes,
      status: transitionRemittanceStatus('pending_transfer', 'report_transfer'),
      payment_submitted_at: new Date().toISOString(),
    })
    .eq('id', leadId)
    .eq('source', 'course_payment')
    .eq('email', user.email.trim().toLowerCase())
    .eq('status', 'pending_transfer').eq('registration_status', 'active')
    .select('id, course_slug, preferred_course, status, amount_text, billing_start_session_date, prior_attendance_claimed, attendance_verification_status, transfer_last_five, student_review_message, created_at, payment_submitted_at')
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: '找不到可更新的報名記錄，或這筆報名不屬於目前帳號。' }, { status: 404 })
  }

  return NextResponse.json({ enrollment: courseEnrollmentPayload(data) })
}
import { awardProfileBadge } from '@/lib/award-profile-badge'
import { getIsolatedTestAccount, updateIsolatedTestState } from '@/lib/test-account'
import { archivedSeasonResponse } from '@/lib/season-write-guard'
