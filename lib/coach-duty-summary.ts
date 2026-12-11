/**
 * 期間應到口徑
 *
 * 改前（第一批）：同一期間內，未停課的課表先把「同一班、同一天」的多位教練併成一節。
 * 這一節只要其中一位已核准請假，或有代班已接手，整節就從應到扣掉，而且只扣一次。
 * 上方彙總不跟教練篩選走。
 * `legacyPeriodExpectedCount` 更早，是未停課的教練課次條數。
 *
 * 改後（本批，按教練）：
 * 一筆 = 一位被排到的教練 × 一個班級 × 一個上課日期。
 * 沒選教練時，不把多位教練的同一節合併成一節，而是各算各的再加總。
 * 選了某位教練時，只算這位教練在季度課表裡被排到的節：
 *   應到 = 排班節數 − 他自己已核准的請假 − 他被別人代班且代班已生效的節。
 *   請假與代班落在同一節只扣一次。
 *   被請的代班教練拒絕時，這一節算回原教練，不從原教練扣除。
 * 停課不計入。不是報名人數。
 * 已簽到、遲到、未簽到、請假，以及待班、完成，改跟教練篩選走，點數字下鑽的是同一批課次。
 * 教練到課率只拿這位教練扣完請假與已生效代班後的應到節來算，不混入學員到課率。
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
  substituteResponse?: string
  substituteCoachId?: string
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

export function substituteRefused(row: Pick<DutySummaryRow, 'substituteResponse'>) {
  return row.substituteResponse === 'rejected'
}

/** 代班已接手：實際授課的人已換成別人，而且對方沒有拒絕。舊資料沒有回覆欄位時，角色已是代班也算生效。 */
export function substituteTookEffect(row: Pick<DutySummaryRow, 'actualCoachId' | 'scheduledCoachId' | 'coachRole' | 'substituteResponse'>) {
  if (substituteRefused(row)) return false
  if (row.substituteResponse === 'pending' || row.substituteResponse === 'none') return false
  const handedOff = Boolean(row.actualCoachId && row.scheduledCoachId && row.actualCoachId !== row.scheduledCoachId)
  if (!handedOff) return false
  if (row.substituteResponse === 'accepted') return true
  return row.substituteResponse == null && row.coachRole === 'substitute'
}

/** 這一筆排班要不要從原教練的應到扣掉。拒絕代班時整筆算回，不扣。 */
export function assignmentDeduction(row: DutySummaryRow): 'leave' | 'substitute' | null {
  if (row.isCancelled || substituteRefused(row)) return null
  if (isApprovedLeave(row)) return 'leave'
  if (substituteTookEffect(row)) return 'substitute'
  return null
}

export function dutyRowMatchesCoach(row: DutySummaryRow, coachId?: string) {
  if (!coachId || coachId === 'all') return true
  return [row.scheduledCoachId, row.actualCoachId, row.substituteCoachId].includes(coachId)
}

function scheduledRows(rows: readonly DutySummaryRow[], coachId?: string) {
  const scoped = coachId && coachId !== 'all'
    ? rows.filter((row) => row.scheduledCoachId === coachId)
    : rows
  return scoped.filter((row) => !row.isCancelled)
}

/** 改前更早的口徑，保留給對照與測試。 */
export function legacyPeriodExpectedCount(rows: readonly DutySummaryRow[]) {
  return rows.filter((row) => !row.isCancelled).length
}

export function periodExpectedBreakdown(rows: readonly DutySummaryRow[], coachId?: string) {
  const active = scheduledRows(rows, coachId)
  let leaveSessions = 0
  let substituteSessions = 0
  for (const row of active) {
    const deduction = assignmentDeduction(row)
    if (deduction === 'leave') leaveSessions += 1
    else if (deduction === 'substitute') substituteSessions += 1
  }
  const timetable = active.length
  return {
    timetable,
    leaveSessions,
    substituteSessions,
    expected: timetable - leaveSessions - substituteSessions,
  }
}

/** 教練到課率：分子是應到節裡準時或遲到，分母是扣完請假與已生效代班後的應到。不含學員點名。 */
export function coachAttendanceRate(rows: readonly DutySummaryRow[], coachId?: string) {
  const expectedRows = scheduledRows(rows, coachId).filter((row) => !assignmentDeduction(row))
  const attended = expectedRows.filter((row) => (
    (row.attendanceState === 'on_time' || row.attendanceState === 'late')
    && row.actualCoachId === row.scheduledCoachId
  )).length
  const expected = expectedRows.length
  return {
    attended,
    expected,
    rate: expected > 0 ? attended / expected : null,
  }
}

export function dutyStatusBuckets<T extends DutySummaryRow>(rows: readonly T[]) {
  return {
    checkedIn: rows.filter((row) => row.attendanceState === 'on_time'),
    late: rows.filter((row) => row.attendanceState === 'late'),
    missed: rows.filter((row) => row.attendanceState === 'not_checked_in' || row.attendanceState === 'substitute_absent'),
    leave: rows.filter((row) => isApprovedLeave(row)),
    awaitingSubstitute: rows.filter((row) => isApprovedLeave(row) && !row.actualCoachId && row.substituteResponse !== 'rejected'),
    substituteCompleted: rows.filter((row) => isApprovedLeave(row) && Boolean(row.actualCoachId) && row.actualCoachId !== row.scheduledCoachId && (row.attendanceState === 'on_time' || row.attendanceState === 'late')),
  }
}
