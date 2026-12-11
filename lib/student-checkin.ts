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

export function attendanceVerification(checkedIn: boolean, coachStatus?: string) {
  if (checkedIn && coachStatus === 'present') return '學員已解鎖課表；官方到課以教練代打為準'
  if (checkedIn && coachStatus && coachStatus !== 'present') return '學員已解鎖課表，教練點名不是到課'
  if (checkedIn) return '已解鎖當天課表，不算官方到課'
  if (coachStatus === 'present') return '教練代打，計入到課率'
  return '尚未打卡，課表仍依上課前 1 小時開放'
}
