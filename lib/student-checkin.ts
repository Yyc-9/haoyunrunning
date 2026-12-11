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

export function validStudentGpsFix(latitude: unknown, longitude: unknown) {
  const lat = typeof latitude === 'number' ? latitude : typeof latitude === 'string' && latitude.trim() ? Number(latitude) : Number.NaN
  const lng = typeof longitude === 'number' ? longitude : typeof longitude === 'string' && longitude.trim() ? Number(longitude) : Number.NaN
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

/**
 * 學員自打卡只說明課表鎖有沒有解開，不把自打卡算成官方到課。
 * 官方到課只看教練代打的 present。
 */
export function attendanceVerification(checkedIn: boolean, coachStatus?: string) {
  if (coachStatus === 'present') return checkedIn ? '官方到課（教練代打）' : '官方到課（教練代打，學員未自行打卡）'
  if (coachStatus === 'excused') return '官方紀錄：請假'
  if (coachStatus === 'deducted') return '官方紀錄：已扣除'
  if (checkedIn) return '已自行打卡，只解鎖今天的訓練計劃，不算官方到課'
  return '尚未有官方到課紀錄'
}

/** 學員到課率只計教練代打。自打卡不在這份狀態裡，也不進分子或分母。 */
export function studentOfficialAttendanceRate(statuses: readonly string[]) {
  const marked = statuses.filter((status) => status === 'present' || status === 'excused' || status === 'deducted')
  const present = marked.filter((status) => status === 'present').length
  return {
    present,
    marked: marked.length,
    rate: marked.length > 0 ? present / marked.length : null,
  }
}
