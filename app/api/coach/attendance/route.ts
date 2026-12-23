import { NextRequest, NextResponse } from 'next/server'
import { getAdminProfile } from '@/lib/admin-auth'
import { getDefaultCourseCoachKeys } from '@/lib/coach-profiles'
import { attendanceCourseLabel, taipeiDateKey, type CourseAttendanceStatus } from '@/lib/course-attendance'
import { COACH_ATTENDANCE_WINDOW_MESSAGE, coachAttendanceStartTime, coachAttendanceWindowOpen } from '@/lib/coach-duty-policy'
import { coachAttendanceCourseVisible, pickAttendanceFocus } from '@/lib/coach-workspace-focus'
import { getCourseSeasons } from '@/lib/course-seasons-server'
import { applyCourseOverrides } from '@/lib/managed-courses'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { allowedSessionDateSet, filterCourseEnrollmentsByAccess, filterCourseMakeupsBySessionAccess, filterRowsBySessionAccess, isEnrollmentInAttendanceSession } from '@/lib/coach-attendance-access'
import { syncCoachSessionAssignments } from '@/lib/coach-session-duty'
import { coachCanAccessSeasonAttendance, seasonLastClassDate } from '@/lib/coach-season-access'
import { getCoachLeaveOptions } from '@/lib/coach-leave-options'
import { getIsolatedMondayCourse, getIsolatedTestAccount, isolatedTestStudentFixtures, updateIsolatedTestState } from '@/lib/test-account'

const noStoreHeaders = { 'Cache-Control': 'no-store' }
const attendanceStatuses = new Set<CourseAttendanceStatus>(['present', 'excused', 'deducted'])

type AttendanceRequest = {
  intent?: 'save_attendance' | 'set_session_cancellation' | 'resolve_leave'
  enrollmentId?: string
  leaveMode?: 'in_person' | 'self_training'
  targetCourseSeasonCourseId?: string
  targetSessionDate?: string
  courseSeasonCourseId?: string
  sessionDate?: string
  cancelled?: boolean
  cancellationReason?: string
  records?: Array<{
    enrollmentId?: string
    status?: CourseAttendanceStatus | 'unmarked'
    note?: string
  }>
}

function cleanText(value: unknown, maxLength = 300) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function payloadText(payload: unknown, key: string) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return ''
  return cleanText((payload as Record<string, unknown>)[key], 120)
}

async function loadAccess(request: NextRequest) {
  if (!supabaseAdmin) {
    return { response: NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers: noStoreHeaders }) }
  }

  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) {
    return { response: NextResponse.json({ error: '請先登入教練帳號。' }, { status: 401, headers: noStoreHeaders }) }
  }

  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount) {
    if (testAccount.currentMode !== 'coach') return { response: NextResponse.json({ error: '請先切換至教練測試模式。' }, { status: 403, headers: noStoreHeaders }) }
    const course = await getIsolatedMondayCourse(testAccount)
    if (!course) return { user, courses: [], courseNames: new Map<string, string>(), testAccount }
    const courses = [{
      seasonId: course.seasonId, seasonName: course.seasonName, courseSeasonCourseId: course.courseSeasonCourseId,
      courseSlug: course.courseSlug, courseName: course.courseName, weekday: course.weekday, location: course.location,
      meetingPoint: course.meetingPoint, startTime: course.startTime, classTime: course.classTime, sessionDates: course.sessionDates,
    }]
    return { user, courses, courseNames: new Map([[`${course.seasonId}:${course.courseSlug}`, attendanceCourseLabel(course.courseName)]]), testAccount }
  }

  const [{ data: account, error: accountError }, adminProfile, seasons] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, role').eq('id', user.id).single(),
    getAdminProfile(user),
    getCourseSeasons({ includeRegistrationStats: false }),
  ])

  if (accountError || !account) {
    return { response: NextResponse.json({ error: accountError?.message || '找不到帳號資料。' }, { status: 500, headers: noStoreHeaders }) }
  }
  const isAdmin = Boolean(adminProfile)
  if (!isAdmin && account.role !== 'coach') {
    return { response: NextResponse.json({ error: '目前帳號尚未取得教練權限。' }, { status: 403, headers: noStoreHeaders }) }
  }

  const { data: publicProfile, error: publicProfileError } = isAdmin
    ? { data: null, error: null }
    : await supabaseAdmin
        .from('coach_public_profiles')
        .select('coach_key')
        .eq('owner_profile_id', user.id)
        .maybeSingle()

  if (publicProfileError) {
    return { response: NextResponse.json({ error: publicProfileError.message }, { status: 500, headers: noStoreHeaders }) }
  }

  await syncCoachSessionAssignments()
  const { data: sessionAssignments, error: assignmentError } = isAdmin
    ? { data: [], error: null }
    : await supabaseAdmin
        .from('coach_session_assignments')
        .select('course_season_course_id, session_date, scheduled_coach_id, actual_coach_id, leave_status')
        .or(`scheduled_coach_id.eq.${user.id},actual_coach_id.eq.${user.id}`)
  if (assignmentError) {
    return { response: NextResponse.json({ error: assignmentError.message }, { status: 500, headers: noStoreHeaders }) }
  }

  // Drafts and archived quarters stay in the database. They are not attendance targets.
  // A completed previous quarter stays open for coaches until its last class.
  // Administrators can still correct a completed quarter after that date.
  const activeSeasons = seasons.filter((season) => coachCanAccessSeasonAttendance(season, { isAdmin }))
  const courseNames = new Map<string, string>()
  const courses = activeSeasons.flatMap((season) => {
    // Public listing visibility must not hide an assigned class from its coach.
    const managedCourses = applyCourseOverrides(season.courseOverrides, { onlyConfigured: true, includeInactive: true })
    for (const course of managedCourses) courseNames.set(`${season.id}:${course.slug}`, attendanceCourseLabel(course.name))

    return managedCourses.flatMap((course) => {
      const courseSeasonCourseId = season.courseOfferingIds[course.slug]
      const billingConfig = season.courseBillingConfigs[course.slug]
      if (!courseSeasonCourseId || !billingConfig?.scheduleReady) return []

      const coachKeys = season.courseOverrides[course.slug]?.coachKeys ?? getDefaultCourseCoachKeys(course.slug)
      const isRegularCoach = Boolean(publicProfile?.coach_key && coachKeys.includes(publicProfile.coach_key))
      const allowedSessionDates = isAdmin
        ? billingConfig.sessionDates
        : (sessionAssignments ?? [])
            .filter((assignment) => assignment.course_season_course_id === courseSeasonCourseId)
            .filter((assignment) => (assignment.actual_coach_id === user.id && (isRegularCoach || assignment.actual_coach_id !== assignment.scheduled_coach_id)) || (isRegularCoach && assignment.scheduled_coach_id === user.id && assignment.leave_status !== 'approved'))
            .map((assignment) => assignment.session_date)
            .filter((date) => billingConfig.sessionDates.includes(date))
      if (!isAdmin && !isRegularCoach && allowedSessionDates.length === 0) return []
      if (!isAdmin && allowedSessionDates.length === 0) return []

      return [{
        seasonId: season.id,
        seasonName: season.name,
        seasonCode: season.code || '',
        seasonStatus: season.status,
        isCurrentSeason: season.isCurrent,
        lastClassDate: seasonLastClassDate(season),
        courseSeasonCourseId,
        courseSlug: course.slug,
        courseName: course.name,
        weekday: course.weekday || '',
        location: course.location,
        meetingPoint: course.meetingPoint || '',
        startTime: season.courseOverrides[course.slug]?.startTime || '',
        classTime: course.classTime || course.time || '',
        sessionDates: [...new Set(allowedSessionDates)].sort(),
      }]
    })
  })

  const seasonRank = (status: string) => status === 'enrolling' || status === 'active' ? 0 : 1
  courses.sort((left, right) => seasonRank(left.seasonStatus) - seasonRank(right.seasonStatus)
    || Number(right.isCurrentSeason) - Number(left.isCurrentSeason)
    || (left.weekday || '').localeCompare(right.weekday || '', 'zh-Hant')
    || (left.startTime || '').localeCompare(right.startTime || '')
    || (left.courseName || '').localeCompare(right.courseName || '', 'zh-Hant'))
  const today = taipeiDateKey()
  const visibleCourses = courses.filter((course) => coachAttendanceCourseVisible(course, today, isAdmin))
  return { user, courses: visibleCourses, courseNames, includesEveryOperatingClass: isAdmin }
}

export async function GET(request: NextRequest) {
  const access = await loadAccess(request)
  if ('response' in access) return access.response

  const leaveCourseId = request.nextUrl.searchParams.get('leaveOptionsFor')
  if (leaveCourseId) {
    const course = access.courses.find(item => item.courseSeasonCourseId === leaveCourseId)
    const date = request.nextUrl.searchParams.get('sessionDate') ?? ''
    if (!course?.sessionDates.includes(date)) return NextResponse.json({ error: '沒有這堂課的請假管理權限。' }, { status: 403, headers: noStoreHeaders })
    try {
      const enrollmentId = request.nextUrl.searchParams.get('enrollmentId')
      let originalHomeId = leaveCourseId
      if (enrollmentId) {
        const { data, error } = await supabaseAdmin!.from('course_makeup_requests')
          .select('original_course_season_course_id').eq('enrollment_id', enrollmentId)
          .eq('target_course_season_course_id', leaveCourseId).eq('target_session_date', date)
          .in('status', ['scheduled', 'forfeited']).maybeSingle()
        if (error) throw error
        if (data) originalHomeId = data.original_course_season_course_id
      }
      return NextResponse.json({ options: await getCoachLeaveOptions(course.seasonId, leaveCourseId, date, originalHomeId) }, { headers: noStoreHeaders })
    } catch {
      return NextResponse.json({ error: '讀取補課課次失敗，請重試。' }, { status: 503, headers: noStoreHeaders })
    }
  }

  if (access.courses.length === 0) {
    return NextResponse.json({
      courses: [], enrollments: [], attendance: [], makeups: [], cancellations: [],
      focus: { courseId: '', sessionDate: '', seasonId: '' },
      includesEveryOperatingClass: 'includesEveryOperatingClass' in access ? access.includesEveryOperatingClass : false,
    }, { headers: noStoreHeaders })
  }

  const testAccount = 'testAccount' in access ? access.testAccount : undefined
  if (testAccount) {
    const course = access.courses[0]
    const students = isolatedTestStudentFixtures()
    const saved = (testAccount.sandboxState.coachAttendance ?? {}) as Record<string, Record<string, { status: CourseAttendanceStatus; note?: string; markedAt?: string }>>
    const cancellations = (testAccount.sandboxState.coachCancellations ?? {}) as Record<string, string>
    const enrollments = students.map((row) => ({
      id: row.id, season_id: course.seasonId, course_season_course_id: course.courseSeasonCourseId, course_slug: course.courseSlug,
      home_course_name: attendanceCourseLabel(course.courseName), name: row.student?.name ?? '測試學員', email: row.student?.email ?? '',
      status: 'approved', billing_start_session_date: null, prior_attendance_claimed: false, attendance_verification_status: 'verified',
      emergency_contact_name: '測試聯絡人', emergency_contact_phone: '0900-000-000',
    }))
    const attendance = Object.entries(saved).flatMap(([sessionDate, rows]) => Object.entries(rows).map(([enrollmentId, record]) => ({
      id: `test-attendance:${sessionDate}:${enrollmentId}`, course_season_course_id: course.courseSeasonCourseId,
      session_date: sessionDate, enrollment_id: enrollmentId, status: record.status, note: record.note ?? '',
      marked_by: access.user.id, marked_at: record.markedAt ?? new Date().toISOString(), updated_at: record.markedAt ?? new Date().toISOString(),
    })))
    return NextResponse.json({
      courses: access.courses, enrollments, attendance, makeups: [],
      cancellations: Object.entries(cancellations).map(([sessionDate, reason]) => ({ id: `test-cancel:${sessionDate}`, course_season_course_id: course.courseSeasonCourseId, session_date: sessionDate, reason })),
      isolatedTest: true,
    }, { headers: noStoreHeaders })
  }

  const seasonIds = [...new Set(access.courses.map((course) => course.seasonId))]
  const offeringIds = access.courses.map((course) => course.courseSeasonCourseId)
  const courseAccess = new Set(access.courses.map((course) => `${course.seasonId}:${course.courseSlug}`))
  const sessionAccess = allowedSessionDateSet(access.courses)

  const [enrollmentResult, attendanceResult, makeupResult, cancellationResult, checkinResult] = await Promise.all([
    supabaseAdmin!
      .from('signup_leads')
      .select('id, season_id, course_season_course_id, course_slug, name, email, status, billing_start_session_date, prior_attendance_claimed, attendance_verification_status, created_at, payload')
      .eq('source', 'course_payment')
      .in('season_id', seasonIds)
      .eq('registration_status', 'active')
      .order('created_at', { ascending: false }),
    supabaseAdmin!
      .from('course_attendance_records')
      .select('id, course_season_course_id, session_date, enrollment_id, status, note, marked_by, marked_at, updated_at')
      .in('course_season_course_id', offeringIds)
      .order('session_date', { ascending: false }),
    supabaseAdmin!
      .from('course_makeup_requests')
      .select('id, season_id, enrollment_id, original_course_season_course_id, original_course_slug, original_session_date, target_course_season_course_id, target_course_slug, target_session_date, status, requested_at, updated_at')
      .or(`target_course_season_course_id.in.(${offeringIds.join(',')}),original_course_season_course_id.in.(${offeringIds.join(',')})`)
      .neq('status', 'cancelled')
      .order('target_session_date', { ascending: false }),
    supabaseAdmin!
      .from('course_session_cancellations')
      .select('id, course_season_course_id, session_date, reason, cancelled_by, cancelled_at, updated_at')
      .in('course_season_course_id', offeringIds)
      .order('session_date', { ascending: false }),
    supabaseAdmin!.from('student_course_checkins').select('enrollment_id, course_season_course_id, session_date, checked_in_at').in('course_season_course_id', offeringIds),
  ])

  const firstError = [enrollmentResult.error, attendanceResult.error, makeupResult.error, cancellationResult.error, checkinResult.error].find(Boolean)
  if (firstError) {
    return NextResponse.json({ error: firstError.message }, { status: 500, headers: noStoreHeaders })
  }

  const attendance = filterRowsBySessionAccess(attendanceResult.data ?? [], sessionAccess)
  const makeups = (makeupResult.data ?? []).filter((row) =>
    filterCourseMakeupsBySessionAccess([row], sessionAccess).length > 0
    || sessionAccess.get(row.original_course_season_course_id)?.has(row.original_session_date))
  const cancellations = filterRowsBySessionAccess(cancellationResult.data ?? [], sessionAccess)
  const makeupEnrollmentIds = new Set(makeups.map((requestRow) => requestRow.enrollment_id))
  const seen = new Set<string>()
  const permittedEnrollments = filterCourseEnrollmentsByAccess(enrollmentResult.data ?? [], courseAccess, makeupEnrollmentIds)
  const enrollments = permittedEnrollments.flatMap((row) => {
    const hasRegularAccess = Boolean(row.season_id && courseAccess.has(`${row.season_id}:${row.course_slug}`))
    if (!hasRegularAccess && !makeupEnrollmentIds.has(row.id)) return []
    const key = row.id
    if (seen.has(key) && !makeupEnrollmentIds.has(row.id)) return []
    seen.add(key)
    return [{
      id: row.id,
      season_id: row.season_id,
      course_season_course_id: row.course_season_course_id,
      course_slug: row.course_slug,
      home_course_name: access.courseNames.get(`${row.season_id}:${row.course_slug}`) ?? row.course_slug,
      name: row.name,
      email: row.email,
      status: row.status,
      billing_start_session_date: row.billing_start_session_date,
      prior_attendance_claimed: row.prior_attendance_claimed,
      attendance_verification_status: row.attendance_verification_status,
      emergency_contact_name: payloadText(row.payload, 'emergencyContactName'),
      emergency_contact_phone: payloadText(row.payload, 'emergencyContactPhone'),
    }]
  })

  return NextResponse.json({
    courses: access.courses,
    focus: pickAttendanceFocus(access.courses, taipeiDateKey()),
    includesEveryOperatingClass: 'includesEveryOperatingClass' in access ? access.includesEveryOperatingClass : false,
    enrollments,
    attendance,
    checkins: filterRowsBySessionAccess(checkinResult.data ?? [], sessionAccess),
    makeups,
    cancellations,
  }, { headers: noStoreHeaders })
}

export async function POST(request: NextRequest) {
  const access = await loadAccess(request)
  if ('response' in access) return access.response

  const body = (await request.json().catch(() => ({}))) as AttendanceRequest
  const courseSeasonCourseId = cleanText(body.courseSeasonCourseId, 80)
  const sessionDate = cleanText(body.sessionDate, 10)
  const course = access.courses.find((item) => item.courseSeasonCourseId === courseSeasonCourseId)

  if (!course || !course.sessionDates.includes(sessionDate)) {
    return NextResponse.json({ error: '班級或課次無效。' }, { status: 400, headers: noStoreHeaders })
  }
  if (!('testAccount' in access && access.testAccount)) {
    const archiveError = await archivedSeasonResponse({ seasonId: course.seasonId })
    if (archiveError) return archiveError
  }
  const testAccount = 'testAccount' in access ? access.testAccount : undefined
  if (body.intent === 'resolve_leave') {
    if (testAccount) return NextResponse.json({ error: '隔離測試帳號不會建立正式補課，請使用本機預覽測試此流程。' }, { status: 409, headers: noStoreHeaders })
    if (!['in_person', 'self_training'].includes(body.leaveMode ?? '')) return NextResponse.json({ error: '請選擇請假處理方式。' }, { status: 400, headers: noStoreHeaders })
    const enrollmentId = cleanText(body.enrollmentId, 80)
    const { data: enrollment, error: enrollmentError } = await supabaseAdmin!.from('signup_leads')
      .select('id, course_season_course_id, billing_start_session_date').eq('id', enrollmentId).eq('source', 'course_payment').eq('registration_status', 'active')
      .eq('season_id', course.seasonId).maybeSingle()
    if (enrollmentError || !enrollment) return NextResponse.json({ error: '只能替本班有效報名的學員安排請假；補課不能再產生新的補課資格。' }, { status: 403, headers: noStoreHeaders })
    if (enrollment.course_season_course_id !== courseSeasonCourseId) {
      const { data: makeup, error } = await supabaseAdmin!.from('course_makeup_requests')
        .select('id').eq('enrollment_id', enrollmentId).eq('season_id', course.seasonId)
        .eq('target_course_season_course_id', courseSeasonCourseId).eq('target_session_date', sessionDate)
        .in('status', ['scheduled', 'forfeited']).maybeSingle()
      if (error || !makeup) return NextResponse.json({ error: '沒有可順延的本堂補課安排。' }, { status: 403, headers: noStoreHeaders })
    }
    if (enrollment.course_season_course_id === courseSeasonCourseId && !isEnrollmentInAttendanceSession(enrollment, courseSeasonCourseId, sessionDate)) return NextResponse.json({ error: '尚未到學員入班日期，不能登記本堂請假。' }, { status: 400, headers: noStoreHeaders })
    const { error } = await supabaseAdmin!.rpc('resolve_coach_course_leave', {
      p_enrollment_id: enrollmentId, p_course_id: courseSeasonCourseId, p_session_date: sessionDate,
      p_actor_id: access.user.id, p_mode: body.leaveMode,
      p_target_course_id: body.leaveMode === 'in_person' ? cleanText(body.targetCourseSeasonCourseId, 80) || null : null,
      p_target_date: body.leaveMode === 'in_person' ? cleanText(body.targetSessionDate, 10) || null : null,
    })
    if (error) return NextResponse.json({ error: /capacity reached/i.test(error.message) ? '這堂補課已滿，請選擇其他課次。' : /already finalized/i.test(error.message) ? '本堂點名或補課已完成，不能再更改請假方式。' : error.message }, { status: 409, headers: noStoreHeaders })
    return NextResponse.json({ message: body.leaveMode === 'self_training' ? '已登記自主訓練；可由教練調整補課方式。' : '請假與線下補課已一併儲存，補課班級的教練會看到這位學員。' }, { headers: noStoreHeaders })
  }
  if (testAccount) {
    if (body.intent === 'set_session_cancellation') {
      await updateIsolatedTestState(testAccount, (state) => {
        const current = { ...(state.coachCancellations as Record<string, string> | undefined) }
        if (body.cancelled) current[sessionDate] = cleanText(body.cancellationReason, 300) || '測試停課'
        else delete current[sessionDate]
        return { ...state, coachCancellations: current }
      })
      return NextResponse.json({ message: body.cancelled ? '測試課次已標記停課，不影響正式課表。' : '測試課次已恢復。', isolatedTest: true }, { headers: noStoreHeaders })
    }
    const startTime = coachAttendanceStartTime(course.startTime || '', course.classTime || '')
    if (!coachAttendanceWindowOpen(sessionDate, startTime, course.classTime || '')) {
      return NextResponse.json({ error: startTime ? COACH_ATTENDANCE_WINDOW_MESSAGE : '本堂尚未設定簽到判定開始時間，請聯絡管理員補齊。' }, { status: 400, headers: noStoreHeaders })
    }
    const allowedIds = new Set(isolatedTestStudentFixtures().map((row) => row.id))
    const requested = (body.records ?? []).slice(0, 20).map((record) => ({
      enrollmentId: cleanText(record.enrollmentId, 80), status: record.status, note: cleanText(record.note, 300),
    })).filter((record) => allowedIds.has(record.enrollmentId) && (record.status === 'unmarked' || attendanceStatuses.has(record.status as CourseAttendanceStatus)))
    if (!requested.length) return NextResponse.json({ error: '沒有可儲存的測試點名資料。' }, { status: 400, headers: noStoreHeaders })
    await updateIsolatedTestState(testAccount, (state) => {
      const all = { ...(state.coachAttendance as Record<string, Record<string, unknown>> | undefined) }
      const session = { ...(all[sessionDate] ?? {}) }
      for (const record of requested) {
        if (record.status === 'unmarked') delete session[record.enrollmentId]
        else session[record.enrollmentId] = { status: record.status, note: record.note, markedAt: new Date().toISOString() }
      }
      all[sessionDate] = session
      return { ...state, coachAttendance: all }
    })
    return NextResponse.json({ message: `已在獨立沙盒儲存 ${requested.length} 位測試學員的點名結果。`, isolatedTest: true }, { headers: noStoreHeaders })
  }
  if (body.intent === 'set_session_cancellation') {
    const { error } = await supabaseAdmin!.rpc('set_course_session_cancellation', {
      p_course_id: courseSeasonCourseId,
      p_date: sessionDate,
      p_cancelled: Boolean(body.cancelled),
      p_reason: cleanText(body.cancellationReason, 300),
      p_actor: access.user.id,
    })
    if (error) return NextResponse.json({ error: error.message }, { status: 409, headers: noStoreHeaders })
    return NextResponse.json({ message: body.cancelled
      ? '本堂已標記為停課；原班學員不列為請假或扣除，受影響的補課學員可重新選擇課次。'
      : '已恢復本堂課程，可重新進行點名。' }, { headers: noStoreHeaders })
  }

  const isAdmin = 'includesEveryOperatingClass' in access && access.includesEveryOperatingClass
  if (isAdmin) {
    if (sessionDate > taipeiDateKey()) {
      return NextResponse.json({ error: '尚未開始的課次不能提前點名。' }, { status: 400, headers: noStoreHeaders })
    }
  } else {
    const startTime = coachAttendanceStartTime(course.startTime || '', course.classTime || '')
    if (!startTime) {
      return NextResponse.json({ error: '本堂尚未設定簽到判定開始時間，請聯絡管理員補齊。' }, { status: 409, headers: noStoreHeaders })
    }
    if (!coachAttendanceWindowOpen(sessionDate, startTime, course.classTime || '')) {
      return NextResponse.json({ error: COACH_ATTENDANCE_WINDOW_MESSAGE }, { status: 400, headers: noStoreHeaders })
    }
  }

  const requested = (body.records ?? []).slice(0, 120).map((record) => ({
    enrollmentId: cleanText(record.enrollmentId, 80),
    status: record.status,
    note: cleanText(record.note, 300),
  })).filter((record) => record.enrollmentId && (record.status === 'unmarked' || attendanceStatuses.has(record.status as CourseAttendanceStatus)))

  if (requested.length === 0) {
    return NextResponse.json({ error: '沒有可儲存的點名資料。' }, { status: 400, headers: noStoreHeaders })
  }

  const { data: cancellation, error: cancellationError } = await supabaseAdmin!
    .from('course_session_cancellations')
    .select('id')
    .eq('course_season_course_id', courseSeasonCourseId)
    .eq('session_date', sessionDate)
    .maybeSingle()
  if (cancellationError) return NextResponse.json({ error: cancellationError.message }, { status: 500, headers: noStoreHeaders })
  if (cancellation) return NextResponse.json({ error: '本堂目前標記為停課，請先恢復開課再儲存點名。' }, { status: 409, headers: noStoreHeaders })

  const enrollmentIds = [...new Set(requested.map((record) => record.enrollmentId))]
  const [enrollmentResult, makeupResult, originalMakeupResult] = await Promise.all([
    supabaseAdmin!
      .from('signup_leads')
      .select('id, name, email, season_id, course_season_course_id, course_slug, status, billing_start_session_date')
      .in('id', enrollmentIds)
      .eq('source', 'course_payment')
      .eq('season_id', course.seasonId)
      .eq('registration_status', 'active'),
    supabaseAdmin!
      .from('course_makeup_requests')
      .select('id, enrollment_id, status')
      .eq('target_course_season_course_id', courseSeasonCourseId)
      .eq('target_session_date', sessionDate)
      .in('enrollment_id', enrollmentIds)
      .in('status', ['scheduled', 'completed', 'forfeited']),
    supabaseAdmin!
      .from('course_makeup_requests')
      .select('id, enrollment_id, status')
      .eq('original_course_season_course_id', courseSeasonCourseId)
      .eq('original_session_date', sessionDate)
      .in('enrollment_id', enrollmentIds)
      .neq('status', 'cancelled'),
  ])

  const firstError = [enrollmentResult.error, makeupResult.error, originalMakeupResult.error].find(Boolean)
  if (firstError) return NextResponse.json({ error: firstError.message }, { status: 500, headers: noStoreHeaders })

  const enrollmentsById = new Map((enrollmentResult.data ?? []).map((enrollment) => [enrollment.id, enrollment]))
  if ((originalMakeupResult.data ?? []).some((makeup) => requested.some((record) => record.enrollmentId === makeup.enrollment_id && record.status !== 'excused'))) {
    return NextResponse.json({ error: '已有請假或補課安排，原班請假紀錄必須保留。若需更正，請先由管理員核對補課狀態。' }, { status: 409, headers: noStoreHeaders })
  }
  const targetMakeupsByEnrollment = new Map((makeupResult.data ?? []).map((makeup) => [makeup.enrollment_id, makeup]))
  const invalidEnrollment = enrollmentIds.find((id) => {
    const enrollment = enrollmentsById.get(id)
    return !enrollment || (enrollment.course_season_course_id !== courseSeasonCourseId && !targetMakeupsByEnrollment.has(id))
  })
  if (invalidEnrollment) {
    return NextResponse.json({ error: '點名名單包含不屬於本班、也未安排本堂補課的學員。' }, { status: 400, headers: noStoreHeaders })
  }
  const targetMakeupIds = new Set(targetMakeupsByEnrollment.keys())
  if (enrollmentIds.some(id => !isEnrollmentInAttendanceSession(enrollmentsById.get(id)!, courseSeasonCourseId, sessionDate, targetMakeupIds))) {
    return NextResponse.json({ error: '點名名單包含尚未入班的學員，請重新載入本堂名單後再儲存。' }, { status: 400, headers: noStoreHeaders })
  }
  if (requested.some(record => record.status === 'excused'
    && enrollmentsById.get(record.enrollmentId)?.course_season_course_id === courseSeasonCourseId
    && !(originalMakeupResult.data ?? []).some(makeup => makeup.enrollment_id === record.enrollmentId))) {
    return NextResponse.json({ error: '請點選「請假」，選擇線下補課或自主訓練後再確認。' }, { status: 409, headers: noStoreHeaders })
  }

  const clears = requested.filter((record) => record.status === 'unmarked').map((record) => record.enrollmentId)
  const updates = requested.filter((record): record is typeof record & { status: CourseAttendanceStatus } => attendanceStatuses.has(record.status as CourseAttendanceStatus))

  if (clears.length) {
    const { error } = await supabaseAdmin!
      .from('course_attendance_records')
      .delete()
      .eq('course_season_course_id', courseSeasonCourseId)
      .eq('session_date', sessionDate)
      .in('enrollment_id', clears)
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStoreHeaders })
  }

  if (updates.length) {
    const now = new Date().toISOString()
    const { error } = await supabaseAdmin!
      .from('course_attendance_records')
      .upsert(updates.map((record) => {
        const enrollment = enrollmentsById.get(record.enrollmentId)!
        return {
          season_id: course.seasonId,
          course_season_course_id: courseSeasonCourseId,
          course_slug: course.courseSlug,
          session_date: sessionDate,
          enrollment_id: enrollment.id,
          student_email: enrollment.email,
          student_name: enrollment.name,
          status: record.status,
          note: record.note,
          marked_by: access.user.id,
          marked_at: now,
          updated_at: now,
        }
      }), { onConflict: 'course_season_course_id,session_date,enrollment_id' })
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStoreHeaders })
  }

  // Makeup completion and reset are synchronized by the database trigger.

  return NextResponse.json({ message: `已儲存 ${requested.length} 位學員的點名結果。` }, { headers: noStoreHeaders })
}
import { archivedSeasonResponse } from '@/lib/season-write-guard'
