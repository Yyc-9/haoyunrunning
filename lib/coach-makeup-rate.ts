export type CoachMakeupRateItem = {
  actualCoachId: string
  checkedInAt: string
  attendanceState: string
  manualCorrection?: boolean
  isCancelled?: boolean
}

export type CoachMakeupRate = {
  makeupCount: number
  checkinCount: number
  rate: number | null
}

/**
 * Makeup rate uses only this coach's own completed duty check-ins.
 * Denominator: normal check-ins and makeup check-ins the coach recorded for themselves.
 * A same-day check-in stored earlier as late still counts as a normal check-in.
 * Numerator: those check-ins marked makeup.
 * Left out: sessions not yet checked in, cancelled sessions, approved leave,
 * and administrator manual corrections.
 */
export function coachMakeupRate(items: readonly CoachMakeupRateItem[], coachId: string): CoachMakeupRate {
  const own = items.filter((item) => (
    Boolean(coachId)
    && item.actualCoachId === coachId
    && Boolean(item.checkedInAt)
    && !item.manualCorrection
    && !item.isCancelled
    && (item.attendanceState === 'on_time' || item.attendanceState === 'late' || item.attendanceState === 'makeup')
  ))
  const makeupCount = own.filter((item) => item.attendanceState === 'makeup').length
  const checkinCount = own.length
  return {
    makeupCount,
    checkinCount,
    rate: checkinCount === 0 ? null : makeupCount / checkinCount,
  }
}

export function formatCoachMakeupRate(rate: number | null) {
  if (rate === null) return '—'
  return `${Math.round(rate * 100)}%`
}
