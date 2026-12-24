export const STUDENT_GPS_CHECKIN_POINTS = 1

export const STUDENT_GPS_CHECKIN_SUCCESS = 'GPS 打卡成功，已獲得 1 積分。當天課表不會因此解鎖。'
export const STUDENT_GPS_CHECKIN_REPEAT = '這堂已經打過卡，不會再加積分。'
export const STUDENT_GPS_CHECKIN_LEDGER_PENDING = 'GPS 打卡成功。積分帳本尚未啟用，這次沒有寫入積分。'
export const STUDENT_GPS_CHECKIN_HINT = 'GPS 成功可獲得 1 積分。同一堂只計一次。失敗不能改用手填，請口頭詢問其他學員。自己打卡不算正式到課。'

export function gpsCheckinPointKey(input: {
  enrollmentId: string
  courseSeasonCourseId: string
  sessionDate: string
}) {
  return `${input.enrollmentId}:${input.courseSeasonCourseId}:${input.sessionDate}`
}

export function gpsPointsFromRows(rows: readonly { points?: number | null }[]) {
  return rows.reduce((sum, row) => sum + (Number(row.points) === 1 ? 1 : 0), 0)
}

export function totalStudentPoints(medalPoints: number, gpsPoints: number) {
  const medals = Number.isFinite(medalPoints) ? medalPoints : 0
  const gps = Number.isFinite(gpsPoints) && gpsPoints > 0 ? gpsPoints : 0
  return medals + gps
}
