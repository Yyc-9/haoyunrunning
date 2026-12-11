export const PROXY_MARK = '【代打】'

export function noteForCoachMark(note: string, status: string) {
  const stripped = note.replace(/^【代打】\s*/u, '')
  if (status !== 'present') return stripped
  return stripped ? `${PROXY_MARK}${stripped}` : PROXY_MARK
}

export function isProxyAttendance(status: string, note = '') {
  return status === 'present' && note.includes(PROXY_MARK)
}

export function studentOfficialRate(records: readonly { status: string }[], rosterCount: number) {
  if (rosterCount <= 0) return null
  const present = records.filter((record) => record.status === 'present').length
  return { present, rosterCount, rate: present / rosterCount }
}

export function validStudentGps(latitude: unknown, longitude: unknown) {
  if (typeof latitude === 'string' && !latitude.trim()) return false
  if (typeof longitude === 'string' && !longitude.trim()) return false
  if (latitude == null || longitude == null) return false
  const lat = typeof latitude === 'number' ? latitude : Number(latitude)
  const lng = typeof longitude === 'number' ? longitude : Number(longitude)
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}
