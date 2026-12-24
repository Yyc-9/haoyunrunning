export type StudentCheckin = {
  enrollment_id: string
  course_season_course_id: string
  session_date: string
  checked_in_at: string
}

// Server and UI share a conservative window; the database enforces it again.
export function studentCheckinOpen(date: string, startTime: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(startTime)) return false
  const start = new Date(`${date}T${startTime.slice(0, 5)}:00+08:00`).getTime()
  return Number.isFinite(start) && now.getTime() >= start - 15 * 60_000 && now.getTime() <= start + 15 * 60_000
}

export const studentGpsFailureMessage = 'GPS 沒有成功，不能改成手動簽到。請口頭詢問其他學員。'

export function openCheckinSession(input: {
  sessionDates: readonly string[]
  cancelledDates: ReadonlySet<string>
  startTime: string
  now: Date
}) {
  return input.sessionDates.find((date) => !input.cancelledDates.has(date) && studentCheckinOpen(date, input.startTime, input.now)) ?? null
}

export function attendanceVerification(checkedIn: boolean, coachStatus?: string) {
  if (checkedIn && coachStatus === 'present') return '學員已 GPS 打卡，教練已點名到課'
  if (checkedIn && coachStatus && coachStatus !== 'present') return '學員已 GPS 打卡，教練點名不是到課'
  if (checkedIn) return '已 GPS 打卡，取得 1 積分'
  if (coachStatus === 'present') return '教練代打，計入到課率'
  return '尚未 GPS 打卡。正式到課仍由教練點名'
}
