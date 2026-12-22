import { NextRequest, NextResponse } from 'next/server'
import { getAdminProfile } from '@/lib/admin-auth'
import { APP_TIME_ZONE_LABEL } from '@/lib/app-time'
import {
  canRecordCoachCheckin,
  canRequestLeaveAtState,
  coachDutyActionCoachId,
  COACH_CHECKIN_WINDOW_MESSAGE,
  coachDutyLeaveWindow,
  coachDutyMakeupOpen,
} from '@/lib/coach-duty-policy'
import { normalizeCoachCheckInPlace } from '@/lib/coach-checkin-location'
import { coachDutyItemsForDisplay } from '@/lib/coach-compensation-display'
import { coachCheckInLocationChoices, coachDutyPunctuality, coachDutyWindow, loadCoachDutyItems, recordCoachCheckInPlace } from '@/lib/coach-session-duty'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { getIsolatedMondayCourse, getIsolatedTestAccount, updateIsolatedTestState } from '@/lib/test-account'

const headers = { 'Cache-Control': 'no-store' }

function clean(value: unknown, length = 500) {
  return typeof value === 'string' ? value.trim().slice(0, length) : ''
}

async function applyAtomicDutyTransition(assignmentId: string, actorProfileId: string, action: string, payload: Record<string, unknown>) {
  return supabaseAdmin!.rpc('apply_coach_duty_transition', {
    p_assignment_id: assignmentId,
    p_action: action,
    p_actor_profile_id: actorProfileId,
    p_payload: payload,
  })
}

async function requireCoach(request: NextRequest) {
  if (!supabaseAdmin) return { error: NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers }) }
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) return { error: NextResponse.json({ error: '請先登入教練帳號。' }, { status: 401, headers }) }
  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount) {
    if (testAccount.currentMode !== 'coach') return { error: NextResponse.json({ error: '請先切換至教練測試模式。' }, { status: 403, headers }) }
    return { user, isAdmin: false, testAccount }
  }
  const [{ data: profile }, admin] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, role').eq('id', user.id).maybeSingle(),
    getAdminProfile(user),
  ])
  if (!admin && profile?.role !== 'coach') return { error: NextResponse.json({ error: '目前帳號沒有教練權限。' }, { status: 403, headers }) }
  return { user, isAdmin: Boolean(admin) }
}

export async function GET(request: NextRequest) {
  const auth = await requireCoach(request)
  if ('error' in auth) return auth.error
  try {
    const testAccount = 'testAccount' in auth ? auth.testAccount : undefined
    if (testAccount) {
      const course = await getIsolatedMondayCourse(testAccount)
      if (!course) return NextResponse.json({ items: [], coaches: [], isolatedTest: true }, { headers })
      const checkins = (testAccount.sandboxState.dutyCheckins ?? {}) as Record<string, { checkedInAt: string; punctuality: 'on_time' | 'late' }>
      const leaves = (testAccount.sandboxState.dutyLeaves ?? {}) as Record<string, { status: 'requested' | 'approved' | 'rejected'; reason: string }>
      const now = new Date()
      const items = course.sessionDates.map((sessionDate) => {
        const id = `test-duty:${sessionDate}`
        const checkin = checkins[sessionDate]
        const leave = leaves[sessionDate]
        const window = coachDutyWindow(sessionDate, course.startTime, now)
        const makeupOpen = coachDutyMakeupOpen(sessionDate, now)
        const attendanceState = checkin
          ? (checkin.checkedInAt && new Date(checkin.checkedInAt).getTime() >= new Date(`${sessionDate}T00:00:00+08:00`).getTime() + 24 * 60 * 60_000 ? 'makeup' : checkin.punctuality)
          : (leave?.status === 'approved' ? 'leave_approved' : window.phase === 'missing' ? 'missing_start_time' : window.phase === 'upcoming' ? 'upcoming' : window.phase === 'open' ? 'check_in_open' : makeupOpen ? 'makeup_open' : 'not_checked_in')
        return {
          id, seasonId: course.seasonId, seasonName: course.seasonName, courseSeasonCourseId: course.courseSeasonCourseId,
          courseSlug: course.courseSlug, courseName: course.courseName, weekday: course.weekday, location: course.location,
          sessionDate, startTime: course.startTime, timeZone: APP_TIME_ZONE_LABEL, scheduledCoachId: auth.user.id,
          scheduledCoachName: '測試教練', actualCoachId: auth.user.id, actualCoachName: '測試教練', coachRole: 'coach',
          leaveStatus: leave?.status ?? 'none', leaveReason: leave?.reason ?? '', recommendedSubstituteId: '', recommendedSubstituteName: '',
          substituteCoachId: '', substituteCoachName: '', substituteResponse: 'none', adminStatus: leave ? 'pending' : 'not_required', adminReason: '',
          attendanceState, checkedInAt: checkin?.checkedInAt ?? '', punctuality: checkin?.punctuality ?? '', checkInPlace: null, manualCorrection: false,
          canViewCheckIn: !leave,
          canCheckIn: !checkin && !leave && (window.phase === 'open' || makeupOpen), checkInOpensAt: window.opensAt?.toISOString() ?? '',
          canRequestLeave: !checkin && !leave, canRespondSubstitute: false,
          managedByAdmin: false,
          salaryStatus: 'pending_rate', salaryStatusLabel: '待設定課酬', isCancelled: false,
        }
      })
      return NextResponse.json({ items: coachDutyItemsForDisplay(items), viewerId: auth.user.id, coaches: [], serverTime: now.toISOString(), timeZone: APP_TIME_ZONE_LABEL, isolatedTest: true }, { headers })
    }
    const [items, coachesResult] = await Promise.all([
      loadCoachDutyItems({ userId: auth.user.id, isAdmin: auth.isAdmin }),
      supabaseAdmin!.from('profiles').select('id, name, email').in('role', ['coach', 'admin']).order('name'),
    ])
    if (coachesResult.error) throw coachesResult.error
    return NextResponse.json({
      items: coachDutyItemsForDisplay(items),
      viewerId: auth.user.id,
      coaches: (coachesResult.data ?? []).map((coach) => ({ id: coach.id, name: coach.name || coach.email || '未命名教練' })),
      serverTime: new Date().toISOString(),
      timeZone: APP_TIME_ZONE_LABEL,
    }, { headers })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : '讀取教練到課資料失敗。' }, { status: 500, headers })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireCoach(request)
  if ('error' in auth) return auth.error
  const body = await request.json().catch(() => ({})) as Record<string, unknown>
  const intent = clean(body.intent, 40)
  const assignmentId = clean(body.assignmentId, 80)
  if (!assignmentId) return NextResponse.json({ error: '缺少課次安排。' }, { status: 400, headers })

  const testAccount = 'testAccount' in auth ? auth.testAccount : undefined
  if (testAccount) {
    const match = assignmentId.match(/^test-duty:(\d{4}-\d{2}-\d{2})$/)
    if (!match) return NextResponse.json({ error: '測試課次無效。' }, { status: 404, headers })
    const sessionDate = match[1]
    const course = await getIsolatedMondayCourse(testAccount)
    if (!course || !course.sessionDates.includes(sessionDate)) return NextResponse.json({ error: '測試課次無效。' }, { status: 404, headers })
    if (intent === 'check_in') {
      const now = new Date()
      const punctuality = coachDutyPunctuality(sessionDate, course.startTime, now)
      if (!punctuality) return NextResponse.json({ error: coachDutyMakeupOpen(sessionDate, now) ? '目前不在補簽時間內；補簽僅限隔天。' : COACH_CHECKIN_WINDOW_MESSAGE }, { status: 409, headers })
      await updateIsolatedTestState(testAccount, (state) => ({
        ...state,
        dutyCheckins: { ...(state.dutyCheckins as Record<string, unknown> | undefined), [sessionDate]: { checkedInAt: now.toISOString(), punctuality } },
      }))
      return NextResponse.json({ message: coachDutyMakeupOpen(sessionDate, now) && coachDutyWindow(sessionDate, course.startTime, now).phase !== 'open' ? '測試沙盒已記錄補簽。' : punctuality === 'on_time' ? '測試沙盒已記錄準時簽到。' : '測試沙盒已記錄遲到簽到。', isolatedTest: true }, { headers })
    }
    if (intent === 'request_leave') {
      const reason = clean(body.reason, 800)
      if (!reason) return NextResponse.json({ error: '請填寫請假原因。' }, { status: 400, headers })
      await updateIsolatedTestState(testAccount, (state) => ({
        ...state,
        dutyLeaves: { ...(state.dutyLeaves as Record<string, unknown> | undefined), [sessionDate]: { status: 'requested', reason } },
      }))
      return NextResponse.json({ message: '測試請假已寫入獨立沙盒，不會通知真實管理員或教練。', isolatedTest: true }, { headers })
    }
    return NextResponse.json({ error: '這項測試操作目前不適用。' }, { status: 400, headers })
  }

  const { data: assignment, error: assignmentError } = await supabaseAdmin!
    .from('coach_session_assignments')
    .select('*')
    .eq('id', assignmentId)
    .maybeSingle()
  if (assignmentError || !assignment) return NextResponse.json({ error: assignmentError?.message || '找不到課次安排。' }, { status: 404, headers })
  if (!auth.isAdmin) {
    const permitted = await loadCoachDutyItems({ userId: auth.user.id, isAdmin: false })
    if (!permitted.some((item) => item.id === assignmentId)) {
      return NextResponse.json({ error: '這堂課已不在你的任課或代班授權範圍。' }, { status: 403, headers })
    }
  }
  const archiveError = await archivedSeasonResponse({ seasonId: assignment.season_id })
  if (archiveError) return archiveError

  const [{ data: existingCheckin, error: existingCheckinError }, { data: cancellation, error: cancellationError }, { data: course, error: courseError }] = await Promise.all([
    supabaseAdmin!.from('coach_session_checkins').select('*').eq('assignment_id', assignment.id).maybeSingle(),
    supabaseAdmin!.from('course_session_cancellations').select('id').eq('course_season_course_id', assignment.course_season_course_id).eq('session_date', assignment.session_date).maybeSingle(),
    supabaseAdmin!.from('course_season_courses').select('start_time, time_zone').eq('id', assignment.course_season_course_id).single(),
  ])
  if (existingCheckinError || cancellationError || courseError || !course) {
    const error = existingCheckinError || cancellationError || courseError
    return NextResponse.json({ error: error?.message || '找不到課程開始時間。' }, { status: 500, headers })
  }

  try {
    if (intent === 'check_in') {
      const managedByAdmin = Boolean(auth.isAdmin && auth.user.id !== assignment.actual_coach_id)
      const actualCoachId = coachDutyActionCoachId({
        action: 'check_in',
        actualCoachId: assignment.actual_coach_id ?? '',
        isAdmin: managedByAdmin,
        scheduledCoachId: assignment.scheduled_coach_id,
        userId: auth.user.id,
      })
      if (!actualCoachId) return NextResponse.json({ error: '只有本堂實際授課教練或管理員可以完成到課簽到。' }, { status: 403, headers })
      const reason = clean(body.reason, 800)
      if (managedByAdmin && !reason) return NextResponse.json({ error: '管理員代登簽到必須填寫原因。' }, { status: 400, headers })
      const startTime = typeof course.start_time === 'string' ? course.start_time.slice(0, 5) : ''
      if (!startTime) return NextResponse.json({ error: '本堂尚未設定簽到判定開始時間，請聯絡管理員補齊。' }, { status: 409, headers })
      const now = new Date()
      const window = coachDutyWindow(assignment.session_date, startTime, now)
      const makeupOpen = coachDutyMakeupOpen(assignment.session_date, now)
      if (cancellation) return NextResponse.json({ error: '本堂已停課，不需要簽到。' }, { status: 409, headers })
      if (!canRecordCoachCheckin({
        cancelled: Boolean(cancellation),
        hasCheckin: Boolean(existingCheckin),
        actualCoachId: assignment.actual_coach_id ?? '',
        scheduledCoachId: assignment.scheduled_coach_id,
        leaveStatus: assignment.leave_status,
        isAdmin: managedByAdmin,
        userId: auth.user.id,
        windowPhase: window.phase,
        makeupOpen,
      })) {
        if (existingCheckin) return NextResponse.json({ error: '本堂已經完成簽到。' }, { status: 409, headers })
        if (window.phase !== 'open' && !(makeupOpen && !managedByAdmin)) return NextResponse.json({ error: makeupOpen ? '管理員代登仍限當天簽到窗口；隔天請由教練本人補簽，或使用人工修正。' : '目前不在簽到開放時間內；當天簽到限課前 45 分鐘至 24:00，補簽僅限隔天。' }, { status: 409, headers })
        return NextResponse.json({ error: '課次狀態已變更，請重新整理後再操作。' }, { status: 409, headers })
      }
      const punctuality = coachDutyPunctuality(assignment.session_date, startTime, now)
      if (!punctuality) return NextResponse.json({ error: '目前不在簽到開放時間內；當天簽到限課前 45 分鐘至 24:00，補簽僅限隔天。' }, { status: 409, headers })
      const { data: transition, error } = await applyAtomicDutyTransition(assignment.id, auth.user.id, 'check_in', { reason })
      if (error) {
        return NextResponse.json({ error: error.message || '簽到狀態已變更，請重新整理。' }, { status: 409, headers })
      }
      const placeNote = await rememberCoachCheckInPlace(assignment.course_season_course_id, assignment.id, body.place)
      return NextResponse.json({
        message: (managedByAdmin
          ? punctuality === 'on_time' ? '已為本堂實際授課教練代登準時到課。' : '已為本堂實際授課教練代登遲到到課。'
          : makeupOpen && window.phase !== 'open' ? '已完成補簽。' : punctuality === 'on_time' ? '已完成準時簽到。' : '已完成遲到簽到。') + placeNote,
        transition,
      }, { headers })
    }

    if (intent === 'request_leave') {
      const reason = clean(body.reason, 800)
      const invitedSubstituteId = clean(body.invitedSubstituteId ?? body.recommendedSubstituteId, 80)
      const scheduledCoachId = coachDutyActionCoachId({
        action: 'request_leave',
        actualCoachId: assignment.actual_coach_id ?? '',
        isAdmin: auth.isAdmin,
        scheduledCoachId: assignment.scheduled_coach_id,
        userId: auth.user.id,
      })
      if (!scheduledCoachId) return NextResponse.json({ error: '只有原定教練或管理員可以提出本堂請假。' }, { status: 403, headers })
      if (!reason) return NextResponse.json({ error: '請填寫請假原因。' }, { status: 400, headers })
      const startTime = typeof course.start_time === 'string' ? course.start_time.slice(0, 5) : ''
      const window = coachDutyLeaveWindow(assignment.session_date, startTime, new Date())
      if (!canRequestLeaveAtState({
        cancelled: Boolean(cancellation),
        hasCheckin: Boolean(existingCheckin),
        isAdmin: auth.isAdmin,
        leaveStatus: assignment.leave_status,
        substituteResponse: assignment.substitute_response,
        windowPhase: window.phase,
        hasReason: Boolean(reason),
      })) {
        if (existingCheckin) return NextResponse.json({ error: '本堂已經完成簽到，不能再提出一般請假。' }, { status: 409, headers })
        if (cancellation) return NextResponse.json({ error: '本堂已停課，不能提出請假或代班變更。' }, { status: 409, headers })
        return NextResponse.json({ error: window.phase === 'closed' ? '課次已結束；只有管理員可填寫原因進行異常處理。' : '代班狀態已更新，請重新整理後再操作。' }, { status: 409, headers })
      }
      const canInvite = assignment.leave_status === 'none'
        || (assignment.leave_status === 'requested' && assignment.substitute_response === 'rejected')
      if (!canInvite) return NextResponse.json({ error: '本堂已有正在處理或已生效的代班安排。' }, { status: 409, headers })
      if (invitedSubstituteId) {
        const { data: invitedCoach, error: invitedCoachError } = await supabaseAdmin!
          .from('profiles')
          .select('id, role')
          .eq('id', invitedSubstituteId)
          .in('role', ['coach', 'admin'])
          .maybeSingle()
        if (invitedCoachError) throw invitedCoachError
        if (!invitedCoach) return NextResponse.json({ error: '受邀帳號目前沒有教練權限。' }, { status: 400, headers })
      }
      const { data: transition, error } = await applyAtomicDutyTransition(assignment.id, auth.user.id, 'request_leave', {
        reason,
        invitedSubstituteId,
      })
      if (error) return NextResponse.json({ error: error.message || '代班狀態已更新，請重新整理後再操作。' }, { status: 409, headers })
      return NextResponse.json({
        message: invitedSubstituteId
          ? auth.isAdmin
            ? '已為本堂原定教練登記請假並送出代班邀請。'
            : '請假與代班邀請已送出，等待受邀教練回覆。'
          : '請假已送出，等待管理員安排代班。',
        transition,
      }, { headers })
    }

    if (intent === 'respond_substitute') {
      const response = clean(body.response, 20)
      if (!['accepted', 'rejected'].includes(response)) return NextResponse.json({ error: '代班回覆無效。' }, { status: 400, headers })
      if (assignment.substitute_coach_id !== auth.user.id || assignment.substitute_response !== 'pending') return NextResponse.json({ error: '這堂課目前沒有等待你回覆的代班邀請。' }, { status: 403, headers })
      const { data: respondingCoach, error: respondingCoachError } = await supabaseAdmin!
        .from('profiles')
        .select('id, role')
        .eq('id', auth.user.id)
        .in('role', ['coach', 'admin'])
        .maybeSingle()
      if (respondingCoachError) throw respondingCoachError
      if (!respondingCoach) return NextResponse.json({ error: '目前帳號沒有教練權限，不能回覆代班邀請。' }, { status: 403, headers })
      const startTime = typeof course.start_time === 'string' ? course.start_time.slice(0, 5) : ''
      const window = coachDutyLeaveWindow(assignment.session_date, startTime, new Date())
      if (cancellation || existingCheckin || window.phase === 'closed' || window.phase === 'missing') {
        return NextResponse.json({ error: cancellation ? '本堂已停課，不能再回覆代班。' : existingCheckin ? '本堂已完成簽到，不能再變更代班。' : '課次已結束或尚未設定開始時間，請由管理員進行異常處理。' }, { status: 409, headers })
      }
      const isDirectInvitation = assignment.admin_status === 'not_required'
      const { data: transition, error } = await applyAtomicDutyTransition(assignment.id, auth.user.id, 'respond_substitute', { response })
      if (error) return NextResponse.json({ error: error.message || '代班邀請已被處理，請重新整理後確認最新狀態。' }, { status: 409, headers })
      return NextResponse.json({
        message: response === 'accepted'
          ? isDirectInvitation
            ? '已接受代班邀請；代班已生效，並同步至管理員後台。'
            : '已接受管理員指派的代班邀請，等待管理員最終確認。'
          : isDirectInvitation
            ? '已拒絕代班邀請；原教練可以重新邀請其他教練。'
            : '已拒絕管理員指派的代班邀請，管理員將重新安排。',
        transition,
      }, { headers })
    }

    return NextResponse.json({ error: '不支援的操作。' }, { status: 400, headers })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : '更新教練到課資料失敗。' }, { status: 500, headers })
  }
}
async function rememberCoachCheckInPlace(courseSeasonCourseId: string, assignmentId: string, requested: unknown) {
  if (!requested || typeof requested !== 'object') return ''
  try {
    const choices = await coachCheckInLocationChoices(courseSeasonCourseId)
    const record = requested as { locationLabel?: unknown; latitude?: unknown; longitude?: unknown; accuracyMeters?: unknown }
    const place = normalizeCoachCheckInPlace({
      requestedLabel: record.locationLabel,
      sessionLocation: choices.sessionLocation,
      presetLocations: choices.presets,
      latitude: record.latitude,
      longitude: record.longitude,
      accuracyMeters: record.accuracyMeters,
    })
    if (!place) return ''
    const recorded = await recordCoachCheckInPlace(assignmentId, place)
    if (!recorded) return ''
    return place.source === 'gps' ? ' 已記錄 GPS 與所選地點。' : ' 已記錄所選地點。'
  } catch {
    return ''
  }
}

import { archivedSeasonResponse } from '@/lib/season-write-guard'
