import { validStudentGps } from './attendance-mark'
import { medalPointValue, pointsFromMedals } from './achievement-catalog'
import { studentCheckinOpen, studentGpsFailureMessage } from './student-checkin'
import { pointGifts } from './student-medals'

/** Preview-only GPS check-in award. Live pages stay on the current medal rules. */
export const PREVIEW_GPS_CHECKIN_POINTS = 1

export const PREVIEW_GPS_CHECKIN_SUCCESS = 'GPS 打卡成功，已獲得 1 積分。當天課表不會因此解鎖。'
export const PREVIEW_GPS_CHECKIN_REPEAT = '這堂已經打過卡，不會再加積分。'
export const PREVIEW_GPS_CHECKIN_CLOSED = '簽到開放時間為開課前 15 分鐘至開課後 15 分鐘。'
export const PREVIEW_GPS_CHECKIN_ATTENDANCE_NOTE = 'GPS 打卡只拿積分，不算正式到課。正式到課仍由教練點名。'

export type PreviewGpsCheckin = {
  enrollmentId: string
  courseSeasonCourseId: string
  sessionDate: string
}

export type PreviewPointGift = {
  slug: string
  name: string
  cost: number
  note: string
}

/** Current live catalog, copied for the preview comparison. Do not write these costs. */
export const livePointGiftCosts = pointGifts.map((gift) => ({
  slug: gift.slug,
  name: gift.name,
  cost: gift.cost,
}))

/**
 * Preview catalog only. Production `pointGifts` stay at 20 / 40 / 80 until
 * a later live change. Existing redemption rows keep the cost charged then.
 */
export const previewPointGifts: PreviewPointGift[] = [
  { slug: 'sticker', name: '好運貼紙', cost: 90, note: '上課時由班級教練線下交給你。' },
  { slug: 'gel', name: '能量膠', cost: 500, note: '上課時由班級教練線下交給你。' },
  { slug: 'towel', name: '跑班毛巾', cost: 1000, note: '上課時由班級教練線下交給你。' },
]

export const previewSampleMedals = ['runner-profile', 'first-course'] as const

export function previewMedalPoints(slugs: readonly string[] = previewSampleMedals) {
  return pointsFromMedals(slugs)
}

export function previewGpsPoints(checkins: readonly PreviewGpsCheckin[]) {
  const keys = new Set(checkins.map((item) => `${item.enrollmentId}:${item.courseSeasonCourseId}:${item.sessionDate}`))
  return keys.size * PREVIEW_GPS_CHECKIN_POINTS
}

export function previewAvailablePoints(input: {
  medalSlugs?: readonly string[]
  checkins: readonly PreviewGpsCheckin[]
  spent?: number
}) {
  const earned = previewMedalPoints(input.medalSlugs ?? previewSampleMedals) + previewGpsPoints(input.checkins)
  const spent = Number.isFinite(input.spent) && (input.spent ?? 0) > 0 ? Number(input.spent) : 0
  return { earned, spent, available: Math.max(0, earned - spent), gpsPoints: previewGpsPoints(input.checkins) }
}

export function previewCheckinKey(checkin: PreviewGpsCheckin) {
  return `${checkin.enrollmentId}:${checkin.courseSeasonCourseId}:${checkin.sessionDate}`
}

export function previewAwardGpsCheckin(input: {
  checkins: readonly PreviewGpsCheckin[]
  next: PreviewGpsCheckin
  sessionDate: string
  startTime: string
  now: Date
  latitude: unknown
  longitude: unknown
  cancelled?: boolean
}) {
  if (input.cancelled) {
    return { ok: false as const, checkins: [...input.checkins], awarded: 0, message: '本堂已停課。' }
  }
  if (!studentCheckinOpen(input.sessionDate, input.startTime, input.now)) {
    return { ok: false as const, checkins: [...input.checkins], awarded: 0, message: PREVIEW_GPS_CHECKIN_CLOSED }
  }
  if (!validStudentGps(input.latitude, input.longitude)) {
    return { ok: false as const, checkins: [...input.checkins], awarded: 0, message: studentGpsFailureMessage }
  }
  const key = previewCheckinKey(input.next)
  if (input.checkins.some((item) => previewCheckinKey(item) === key)) {
    return { ok: true as const, checkins: [...input.checkins], awarded: 0, message: PREVIEW_GPS_CHECKIN_REPEAT }
  }
  return {
    ok: true as const,
    checkins: [...input.checkins, input.next],
    awarded: PREVIEW_GPS_CHECKIN_POINTS,
    message: PREVIEW_GPS_CHECKIN_SUCCESS,
  }
}

export function previewClassPlanUnlockedByGps() {
  return false
}

export const previewDailyCheckinMedalPoints = medalPointValue['daily-checkin']
