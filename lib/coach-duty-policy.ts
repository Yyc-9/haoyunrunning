export type CoachDutyAttendanceState =
  | 'upcoming'
  | 'check_in_open'
  | 'on_time'
  | 'late'
  | 'makeup'
  | 'makeup_open'
  | 'not_checked_in'
  | 'substitute_absent'
  | 'cancelled'
  | 'missing_start_time'
  | 'leave_approved'

export type CoachDutyWindowPhase = 'upcoming' | 'open' | 'closed' | 'missing'

export function coachDutyActionCoachId(input: {
  action: 'check_in' | 'request_leave'
  actualCoachId: string
  isAdmin?: boolean
  scheduledCoachId: string
  userId?: string
}) {
  if (input.action === 'check_in') {
    return input.actualCoachId
      && (input.isAdmin || input.actualCoachId === input.userId)
      ? input.actualCoachId
      : null
  }

  return input.scheduledCoachId
    && (input.isAdmin || input.scheduledCoachId === input.userId)
    ? input.scheduledCoachId
    : null
}

export function canCoachViewCheckInControl(input: {
  cancelled: boolean
  actualCoachId: string
  isAdmin?: boolean
  userId?: string
  scheduledCoachId: string
  leaveStatus: 'none' | 'requested' | 'approved' | 'rejected'
}) {
  return !input.cancelled
    && Boolean(input.actualCoachId)
    && (input.isAdmin || (Boolean(input.userId) && input.actualCoachId === input.userId))
    && !(input.leaveStatus === 'approved' && input.actualCoachId === input.scheduledCoachId)
}

export function canCoachRequestLeave(input: {
  cancelled: boolean
  isAdmin?: boolean
  scheduledCoachId: string
  userId?: string
  leaveStatus: 'none' | 'requested' | 'approved' | 'rejected'
  substituteResponse: 'none' | 'pending' | 'accepted' | 'rejected'
  hasCheckin: boolean
  windowPhase?: CoachDutyWindowPhase
}) {
  if (input.windowPhase && (input.windowPhase === 'closed' || input.windowPhase === 'missing') && !input.isAdmin) return false
  return !input.cancelled
    && (input.isAdmin || input.scheduledCoachId === input.userId)
    && (
      input.leaveStatus === 'none'
      || (input.leaveStatus === 'requested' && input.substituteResponse === 'rejected')
    )
    && !input.hasCheckin
}

/**
 * State guard shared by API transitions. The UI may be stale, so the server
 * must repeat these checks after loading the current assignment.
 */
export function canRequestLeaveAtState(input: {
  cancelled: boolean
  hasCheckin: boolean
  isAdmin?: boolean
  leaveStatus: 'none' | 'requested' | 'approved' | 'rejected'
  substituteResponse: 'none' | 'pending' | 'accepted' | 'rejected'
  windowPhase: CoachDutyWindowPhase
  hasReason?: boolean
}) {
  if (input.cancelled || input.hasCheckin) return false
  if (!(
    input.leaveStatus === 'none'
    || (input.leaveStatus === 'requested' && input.substituteResponse === 'rejected')
  )) return false
  if (input.windowPhase !== 'closed' && input.windowPhase !== 'missing') return true
  return Boolean(input.isAdmin && input.hasReason)
}

export function canReviewLeaveAtState(input: {
  cancelled: boolean
  hasCheckin: boolean
  leaveStatus: 'none' | 'requested' | 'approved' | 'rejected'
  decision: 'approved' | 'rejected'
  windowPhase: CoachDutyWindowPhase
  hasReason?: boolean
}) {
  if (input.cancelled || input.hasCheckin || input.leaveStatus !== 'requested') return false
  if (input.decision === 'rejected' && !input.hasReason) return false
  if ((input.windowPhase === 'closed' || input.windowPhase === 'missing') && !input.hasReason) return false
  return true
}

export function canChangeSubstituteAtState(input: {
  cancelled: boolean
  hasCheckin: boolean
  isAdmin?: boolean
  windowPhase: CoachDutyWindowPhase
  hasReason?: boolean
}) {
  if (input.cancelled || input.hasCheckin) return false
  if (input.windowPhase !== 'closed' && input.windowPhase !== 'missing') return true
  return Boolean(input.isAdmin && input.hasReason)
}

export function canRecordCoachCheckin(input: {
  cancelled: boolean
  hasCheckin: boolean
  actualCoachId: string
  scheduledCoachId: string
  leaveStatus: 'none' | 'requested' | 'approved' | 'rejected'
  isAdmin?: boolean
  userId?: string
  windowPhase: CoachDutyWindowPhase
  makeupOpen?: boolean
}) {
  const sameDayOpen = input.windowPhase === 'open'
  const makeupSelf = Boolean(input.makeupOpen) && !input.isAdmin
  if (input.cancelled || input.hasCheckin || (!sameDayOpen && !makeupSelf)) return false
  if (!input.actualCoachId) return false
  if (input.leaveStatus === 'approved' && input.actualCoachId === input.scheduledCoachId) return false
  return Boolean(input.isAdmin || input.actualCoachId === input.userId)
}

function sessionStart(sessionDate: string, startTime: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return null
  return new Date(`${sessionDate}T${startTime}:00+08:00`)
}

function sessionDayEnd(sessionDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) return null
  return new Date(`${sessionDate}T00:00:00+08:00`).getTime() + 24 * 60 * 60_000
}

export const COACH_CHECKIN_OPENS_BEFORE_MINUTES = 45
export const COACH_CHECKIN_WINDOW_MESSAGE = '目前不在簽到開放時間內；簽到僅限課前 45 分鐘至當天 24:00。'
export const COACH_ATTENDANCE_WINDOW_MESSAGE = '目前不在點名開放時間內；點名僅限課前 45 分鐘至當天 24:00。'

function dutyWindow(
  sessionDate: string,
  startTime: string,
  now: Date,
  opensBeforeMinutes: number,
  closesAtMs: number | null,
): { startsAt: Date | null; opensAt: Date | null; closesAt: Date | null; phase: CoachDutyWindowPhase } {
  const startsAt = sessionStart(sessionDate, startTime)
  if (!startsAt || closesAtMs == null) {
    return {
      startsAt: null,
      opensAt: null,
      closesAt: null,
      phase: 'missing' as const,
    }
  }

  const opensAt = new Date(startsAt.getTime() - opensBeforeMinutes * 60_000)
  const closesAt = new Date(closesAtMs)
  const phase = now < opensAt ? 'upcoming' : now < closesAt ? 'open' : 'closed'
  return { startsAt, opensAt, closesAt, phase }
}

/** Coach self check-in and student roll call share this window. */
export function coachDutyWindow(
  sessionDate: string,
  startTime: string,
  now = new Date(),
): { startsAt: Date | null; opensAt: Date | null; closesAt: Date | null; phase: CoachDutyWindowPhase } {
  return dutyWindow(
    sessionDate,
    startTime,
    now,
    COACH_CHECKIN_OPENS_BEFORE_MINUTES,
    sessionDayEnd(sessionDate),
  )
}

/** Leave, substitute replies, and admin review stay on the previous 15-minute window. */
export function coachDutyLeaveWindow(
  sessionDate: string,
  startTime: string,
  now = new Date(),
): { startsAt: Date | null; opensAt: Date | null; closesAt: Date | null; phase: CoachDutyWindowPhase } {
  const startsAt = sessionStart(sessionDate, startTime)
  if (!startsAt) {
    return {
      startsAt: null,
      opensAt: null,
      closesAt: null,
      phase: 'missing' as const,
    }
  }

  const opensAt = new Date(startsAt.getTime() - 15 * 60_000)
  const closesAt = new Date(startsAt.getTime() + 15 * 60_000)
  const phase = now < opensAt ? 'upcoming' : now <= closesAt ? 'open' : 'closed'
  return { startsAt, opensAt, closesAt, phase }
}

export function coachAttendanceStartTime(startTime = '', classTime = '') {
  const clock = startTime.match(/^([01]\d|2[0-3]):([0-5]\d)/)
  if (clock) return `${clock[1]}:${clock[2]}`
  const parsed = classTime.match(/(?:^|\D)([01]?\d|2[0-3])[:：]([0-5]\d)/)
  if (!parsed) return ''
  return `${parsed[1].padStart(2, '0')}:${parsed[2]}`
}

export function coachAttendanceWindowOpen(
  sessionDate: string,
  startTime: string,
  classTime = '',
  now = new Date(),
) {
  return coachDutyWindow(sessionDate, coachAttendanceStartTime(startTime, classTime), now).phase === 'open'
}

export function coachDutyMakeupOpen(sessionDate: string, now = new Date()) {
  const dayEnd = sessionDayEnd(sessionDate)
  if (dayEnd == null) return false
  return now.getTime() >= dayEnd && now.getTime() < dayEnd + 24 * 60 * 60_000
}

export function coachCheckinIsMakeup(sessionDate: string, checkedInAt: string, manualCorrection = false) {
  if (!checkedInAt || manualCorrection) return false
  const checked = new Date(checkedInAt)
  const dayEnd = sessionDayEnd(sessionDate)
  return dayEnd != null && !Number.isNaN(checked.getTime()) && checked.getTime() >= dayEnd
}

export function coachDutyPunctuality(
  sessionDate: string,
  startTime: string,
  now = new Date(),
) {
  const window = coachDutyWindow(sessionDate, startTime, now)
  if (!window.startsAt) return null
  if (window.phase === 'open') return now <= window.startsAt ? 'on_time' as const : 'late' as const
  if (coachDutyMakeupOpen(sessionDate, now)) return 'late' as const
  return null
}

export function resolveCoachDutyAttendanceState(input: {
  sessionDate: string
  startTime: string
  now: Date
  checkedInPunctuality: 'on_time' | 'late' | null
  checkedInAt?: string
  manualCorrection?: boolean
  leaveApproved: boolean
  hasActualCoach: boolean
  isSubstitute: boolean
  cancelled: boolean
}): CoachDutyAttendanceState {
  if (input.cancelled) return 'cancelled'
  if (!input.startTime) return 'missing_start_time'
  if (input.checkedInPunctuality) {
    return coachCheckinIsMakeup(input.sessionDate, input.checkedInAt ?? '', input.manualCorrection) ? 'makeup' : input.checkedInPunctuality
  }
  if (input.leaveApproved && !input.hasActualCoach) return 'leave_approved'

  const window = coachDutyWindow(input.sessionDate, input.startTime, input.now)
  if (window.phase === 'upcoming') return 'upcoming'
  if (window.phase === 'open') return 'check_in_open'
  if (coachDutyMakeupOpen(input.sessionDate, input.now)) return 'makeup_open'
  return input.isSubstitute ? 'substitute_absent' : 'not_checked_in'
}
