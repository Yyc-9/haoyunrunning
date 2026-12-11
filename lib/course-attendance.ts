export type CourseAttendanceStatus = 'present' | 'excused' | 'deducted'

export type CourseMakeupStatus =
  | 'leave_requested'
  | 'scheduled'
  | 'completed'
  | 'forfeited'
  | 'cancelled'
  | 'needs_reselection'
  | 'self_training'

export type CoachLeaveOption = {
  courseId: string
  courseName: string
  classTime: string
  sessions: Array<{ date: string; remaining: number }>
}

export function isFinalizedLeave(status: CourseMakeupStatus | undefined) {
  return status === 'self_training' || status === 'completed' || status === 'forfeited'
}

export type StudentAttendanceCourse = {
  seasonId: string
  seasonName: string
  courseSeasonCourseId: string
  courseSlug: string
  courseName: string
  weekday: string
  classTime: string
  startTime?: string
  location: string
  sessionDates: string[]
  capacity: number
  approvedCount: number
  registeredCount?: number
  scheduledMakeupCounts: Record<string, number>
}

export type StudentAttendanceEnrollment = {
  id: string
  seasonId: string
  courseSeasonCourseId: string
  courseSlug: string
  courseName: string
  name: string
  email: string
}

export type CourseAttendanceRecord = {
  id: string
  course_season_course_id: string
  session_date: string
  enrollment_id: string
  status: CourseAttendanceStatus
  note: string
  marked_at: string
  updated_at: string
}

export type CourseMakeupRequest = {
  id: string
  season_id: string
  enrollment_id: string
  original_course_season_course_id: string
  original_course_slug: string
  original_session_date: string
  target_course_season_course_id: string | null
  target_course_slug: string | null
  target_session_date: string | null
  status: CourseMakeupStatus
  requested_at: string
  updated_at: string
}

export type CourseSessionCancellation = {
  id: string
  course_season_course_id: string
  session_date: string
  reason: string
}

export function taipeiDateKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function courseSessionStart(sessionDate: string, classTime: string) {
  const match = classTime.match(/(?:^|\D)([01]?\d|2[0-3])[:：]([0-5]\d)/)
  const hours = match?.[1]?.padStart(2, '0') ?? '23'
  const minutes = match?.[2] ?? '59'
  return new Date(`${sessionDate}T${hours}:${minutes}:00+08:00`)
}

export function isBeforeCourseStart(sessionDate: string, classTime: string, now = new Date()) {
  return now.getTime() < courseSessionStart(sessionDate, classTime).getTime()
}

const DEFAULT_PUBLISHED_SESSION_HOURS = 2

function courseSessionStartInstant(sessionDate: string, classTime: string, startTime = '') {
  const clock = startTime.match(/^([01]\d|2[0-3]):([0-5]\d)/)
  if (clock) return new Date(`${sessionDate}T${clock[1]}:${clock[2]}:00+08:00`)
  return courseSessionStart(sessionDate, classTime)
}

function publishedSessionHours(classTime: string) {
  const range = classTime.match(/(\d+(?:\.\d+)?)\s*[-–—－~～至到]\s*(\d+(?:\.\d+)?)\s*(?:小時|小时)/u)
  const single = classTime.match(/(\d+(?:\.\d+)?)\s*(?:小時|小时)/u)
  const hours = Number(range?.[2] ?? single?.[1])
  return Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_PUBLISHED_SESSION_HOURS
}

/**
 * A session stays on the personal list until it ends. Published listings use an
 * explicit range such as 19:00–20:30, or a length such as 19:27（1.5-2 小時）.
 * When neither is present, the site's published class length is 2 hours after
 * the stored start. This does not change the start time shown to students.
 */
export function courseSessionEnd(sessionDate: string, classTime: string, startTime = '') {
  const start = courseSessionStartInstant(sessionDate, classTime, startTime)
  const ranged = classTime.match(/([01]?\d|2[0-3])[:：]([0-5]\d)\s*[-–—－~～至到]\s*([01]?\d|2[0-3])[:：]([0-5]\d)/)
  if (ranged) {
    const end = new Date(`${sessionDate}T${ranged[3].padStart(2, '0')}:${ranged[4]}:00+08:00`)
    if (end.getTime() > start.getTime()) return end
  }
  return new Date(start.getTime() + publishedSessionHours(classTime) * 60 * 60 * 1000)
}

export type TimedCourseSession = {
  key: string
  sessionDate: string
  classTime: string
  startTime?: string
}

/** Closest session that has not ended yet, in Asia/Taipei. Past and later sessions are omitted. */
export function featuredAttendanceKey(sessions: readonly TimedCourseSession[], now = new Date()) {
  const ranked = sessions.flatMap((session, index) => {
    const end = courseSessionEnd(session.sessionDate, session.classTime, session.startTime ?? '').getTime()
    const start = courseSessionStartInstant(session.sessionDate, session.classTime, session.startTime ?? '').getTime()
    if (!Number.isFinite(end) || !(now.getTime() < end)) return []
    return [{ key: session.key, start: Number.isFinite(start) ? start : Number.MAX_SAFE_INTEGER, index }]
  }).sort((first, second) => first.start - second.start || first.index - second.index)
  return ranked[0]?.key ?? null
}

export function nearestUpcomingCourseSession(
  sessionDates: readonly string[],
  classTime: string,
  cancelledDates: ReadonlySet<string>,
  now = new Date(),
) {
  return sessionDates
    .filter((sessionDate) => !cancelledDates.has(sessionDate) && isBeforeCourseStart(sessionDate, classTime, now))
    .sort((first, second) => courseSessionStart(first, classTime).getTime()
      - courseSessionStart(second, classTime).getTime())[0] ?? null
}

export function isCourseSessionAfter(
  candidateDate: string,
  candidateTime: string,
  referenceDate: string,
  referenceTime: string,
) {
  return courseSessionStart(candidateDate, candidateTime).getTime()
    > courseSessionStart(referenceDate, referenceTime).getTime()
}

export type MakeupTargetValidation = {
  valid: boolean
  status?: 400 | 409
  message?: string
}

export function validateMakeupTarget(input: {
  seasonId: string
  seasonEndsOn: string
  homeCourseId: string
  originalSessionDate: string
  originalClassTime: string
  targetCourse: {
    seasonId: string
    courseId: string
    sessionDates: readonly string[]
    classTime: string
  } | null
  targetSessionDate: string
  cancelled: boolean
  coachBackfill?: boolean
  now?: Date
}): MakeupTargetValidation {
  const { targetCourse } = input
  if (
    !targetCourse
    || targetCourse.seasonId !== input.seasonId
    || targetCourse.courseId === input.homeCourseId
  ) {
    return { valid: false, status: 400, message: '補課只能選擇本季度的其他班級。' }
  }
  if (!targetCourse.sessionDates.includes(input.targetSessionDate)) {
    return { valid: false, status: 400, message: '補課課次不在本季度課表內。' }
  }
  if (input.seasonEndsOn && input.targetSessionDate > input.seasonEndsOn) {
    return { valid: false, status: 400, message: '補課課次不可超過本季度結束日。' }
  }
  if (!isCourseSessionAfter(
    input.targetSessionDate,
    targetCourse.classTime,
    input.originalSessionDate,
    input.originalClassTime,
  )) {
    return { valid: false, status: 400, message: '補課只能選擇原請假課次之後的課程。' }
  }
  if (!(input.coachBackfill && input.targetSessionDate >= new Date((input.now ?? new Date()).getTime() + 8 * 3600000 - 7 * 86400000).toISOString().slice(0, 10)) && !isBeforeCourseStart(
    input.targetSessionDate,
    targetCourse.classTime,
    input.now,
  )) {
    return { valid: false, status: 409, message: '只能選擇尚未開始的補課課次。' }
  }
  if (input.cancelled) {
    return { valid: false, status: 409, message: '這一堂目前停課，請選擇其他補課課次。' }
  }
  return { valid: true }
}

export function formatAttendanceDate(date: string, language = 'zh-TW') {
  return new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Taipei',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(`${date}T12:00:00+08:00`))
}

export function attendanceCourseLabel(name: string) {
  const compact = name.replace(/^.*?\s+[XＸ×]\s+/u, '').trim()
  return compact || name
}
