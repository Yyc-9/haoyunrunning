/**
 * 期間應到口徑
 *
 * 改前：期間篩選後、未停課的教練課次條數。
 * 一條 = 一名排班教練 × 一個班級 × 一個上課日期。不是報名人數。
 *
 * 改後：同一期間內，未停課的季度課表節數，減去已核准請假的節，再減去
 * 代班已生效、且這一節還沒有因請假扣過的節。
 * 一節 = 一個班級 × 一個上課日期。多位教練排在同一節只算一節。
 * 這一節只要有已核准請假，或有代班教練已接手，整節從應到扣除，只扣一次。
 * 停課不計入課表節。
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
}

export type DutyDrill =
  | 'checkedIn'
  | 'late'
  | 'missed'
  | 'leave'
  | 'awaitingSubstitute'
  | 'substituteCompleted'

export function timetableSessionKey(row: Pick<DutySummaryRow, 'courseSeasonCourseId' | 'sessionDate'>) {
  return `${row.courseSeasonCourseId}:${row.sessionDate}`
}

export function isApprovedLeave(row: Pick<DutySummaryRow, 'leaveStatus'>) {
  return row.leaveStatus === 'approved'
}

export function isActiveSubstitute(row: Pick<DutySummaryRow, 'actualCoachId' | 'scheduledCoachId' | 'coachRole'>) {
  return Boolean(
    (row.actualCoachId && row.scheduledCoachId && row.actualCoachId !== row.scheduledCoachId)
    || row.coachRole === 'substitute',
  )
}

/** 改前口徑，保留給對照與測試。 */
export function legacyPeriodExpectedCount(rows: readonly DutySummaryRow[]) {
  return rows.filter((row) => !row.isCancelled).length
}

export function periodExpectedBreakdown(rows: readonly DutySummaryRow[]) {
  const active = rows.filter((row) => !row.isCancelled)
  const sessions = new Map<string, DutySummaryRow[]>()
  for (const row of active) {
    const key = timetableSessionKey(row)
    const group = sessions.get(key) ?? []
    group.push(row)
    sessions.set(key, group)
  }

  let leaveSessions = 0
  let substituteSessions = 0
  for (const group of sessions.values()) {
    if (group.some((row) => isApprovedLeave(row))) {
      leaveSessions += 1
      continue
    }
    if (group.some((row) => isActiveSubstitute(row))) substituteSessions += 1
  }

  const timetable = sessions.size
  return {
    timetable,
    leaveSessions,
    substituteSessions,
    expected: timetable - leaveSessions - substituteSessions,
  }
}

export function dutyStatusBuckets<T extends DutySummaryRow>(rows: readonly T[]) {
  return {
    checkedIn: rows.filter((row) => row.attendanceState === 'on_time'),
    late: rows.filter((row) => row.attendanceState === 'late'),
    missed: rows.filter((row) => row.attendanceState === 'not_checked_in' || row.attendanceState === 'substitute_absent'),
    leave: rows.filter((row) => isApprovedLeave(row)),
    awaitingSubstitute: rows.filter((row) => isApprovedLeave(row) && !row.actualCoachId),
    substituteCompleted: rows.filter((row) => isApprovedLeave(row) && Boolean(row.actualCoachId) && (row.attendanceState === 'on_time' || row.attendanceState === 'late')),
  }
}
