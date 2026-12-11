export type OfficialStatus = 'present' | 'excused' | 'deducted'

/** 剩餘課次只扣教練點名的到課與扣除。學員自己的 GPS 打卡不計入。停課也不佔用課次。 */
export function classSessionBalance(input: {
  sessionDates: readonly string[]
  cancelledDates: ReadonlySet<string>
  records: readonly { sessionDate: string; status: OfficialStatus }[]
}) {
  const official = new Map(input.records.map((record) => [record.sessionDate, record.status]))
  const active = input.sessionDates.filter((date) => !input.cancelledDates.has(date))
  const present = active.filter((date) => official.get(date) === 'present').length
  const deducted = active.filter((date) => official.get(date) === 'deducted').length
  return {
    total: active.length,
    present,
    deducted,
    remaining: active.length - present - deducted,
    cancelled: input.sessionDates.length - active.length,
  }
}

export function attendanceHistory(input: {
  sessionDates: readonly string[]
  cancelledDates: ReadonlySet<string>
  records: readonly { sessionDate: string; status: OfficialStatus }[]
  checkins: ReadonlySet<string>
  today: string
}) {
  return input.sessionDates.filter((date) => date < input.today).map((date) => ({
    sessionDate: date,
    cancelled: input.cancelledDates.has(date),
    status: input.records.find((record) => record.sessionDate === date)?.status,
    studentCheckedIn: input.checkins.has(date),
  }))
}
