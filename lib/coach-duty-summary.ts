/**
 * 期間應到：每位教練各自的季度課表節。
 *
 * 上一版把同一班、同一天的多位教練合成一節，只要其中一位已核准請假或代班已接手，整節都扣。
 * 現在每一條排班各自計算：這位教練在課表上被排到的節，減掉他自己已核准的請假，
 * 再減掉他被別人代班且代班已生效的節。同一節只扣一次。
 * 代班教練拒絕時，這一節算回原教練，不扣除。
 * 沒有選教練時，把每位教練的節加總，不把多位教練合併成一節。
 */

export type DutySummaryRow = {
  courseSeasonCourseId: string
  sessionDate: string
  isCancelled: boolean
  attendanceState: string
  leaveStatus: string
  actualCoachId: string
  scheduledCoachId: string
  coachRole?: string
  substituteResponse?: 'none' | 'pending' | 'accepted' | 'rejected' | string
}

export type DutyDrill =
  | 'checkedIn'
  | 'late'
  | 'makeup'
  | 'missed'
  | 'leave'
  | 'awaitingSubstitute'
  | 'substituteCompleted'

export type CoachSlotAdjustment = 'keep' | 'leave' | 'substitute'

export function timetableSessionKey(row: Pick<DutySummaryRow, 'courseSeasonCourseId' | 'sessionDate' | 'scheduledCoachId'>) {
  return `${row.scheduledCoachId}:${row.courseSeasonCourseId}:${row.sessionDate}`
}

export function isApprovedLeave(row: Pick<DutySummaryRow, 'leaveStatus'>) {
  return row.leaveStatus === 'approved'
}

export function coachSlotAdjustment(row: DutySummaryRow): CoachSlotAdjustment {
  if (row.substituteResponse === 'rejected') return 'keep'
  const covered = Boolean(
    row.actualCoachId
    && row.scheduledCoachId
    && row.actualCoachId !== row.scheduledCoachId
    && row.substituteResponse === 'accepted',
  )
  if (covered) return 'substitute'
  if (isApprovedLeave(row)) return 'leave'
  return 'keep'
}

export function coachAttendedSlot(row: DutySummaryRow) {
  return coachSlotAdjustment(row) === 'keep'
    && (row.attendanceState === 'on_time' || row.attendanceState === 'late' || row.attendanceState === 'makeup')
    && row.actualCoachId === row.scheduledCoachId
}

/** 第一批改前口徑：未停課的教練課次條數。 */
export function legacyPeriodExpectedCount(rows: readonly DutySummaryRow[]) {
  return rows.filter((row) => !row.isCancelled).length
}

export function rowsForCoach<T extends Pick<DutySummaryRow, 'scheduledCoachId'>>(rows: readonly T[], coachId = 'all') {
  if (!coachId || coachId === 'all') return [...rows]
  return rows.filter((row) => row.scheduledCoachId === coachId)
}

export function periodExpectedBreakdown(rows: readonly DutySummaryRow[], coachId = 'all') {
  const mine = rowsForCoach(rows, coachId).filter((row) => !row.isCancelled)
  let leaveSessions = 0
  let substituteSessions = 0
  let attended = 0
  for (const row of mine) {
    const adjustment = coachSlotAdjustment(row)
    if (adjustment === 'leave') leaveSessions += 1
    else if (adjustment === 'substitute') substituteSessions += 1
    else if (coachAttendedSlot(row)) attended += 1
  }
  const timetable = mine.length
  const expected = timetable - leaveSessions - substituteSessions
  return {
    timetable,
    leaveSessions,
    substituteSessions,
    expected,
    attended,
    rate: expected > 0 ? attended / expected : null,
  }
}

export function dutyStatusBuckets<T extends DutySummaryRow>(rows: readonly T[]) {
  return {
    checkedIn: rows.filter((row) => row.attendanceState === 'on_time'),
    late: rows.filter((row) => row.attendanceState === 'late'),
    makeup: rows.filter((row) => row.attendanceState === 'makeup'),
    missed: rows.filter((row) => row.attendanceState === 'not_checked_in' || row.attendanceState === 'substitute_absent' || row.attendanceState === 'makeup_open'),
    leave: rows.filter((row) => isApprovedLeave(row)),
    awaitingSubstitute: rows.filter((row) => isApprovedLeave(row) && !row.actualCoachId && row.substituteResponse !== 'rejected'),
    substituteCompleted: rows.filter((row) => isApprovedLeave(row) && Boolean(row.actualCoachId) && row.actualCoachId !== row.scheduledCoachId && (row.attendanceState === 'on_time' || row.attendanceState === 'late' || row.attendanceState === 'makeup')),
  }
}
