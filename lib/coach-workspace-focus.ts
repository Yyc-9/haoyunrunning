export type FocusSeason = {
  id: string
  code: string
  status: string
  isCurrent?: boolean
  lastClassDate?: string
}

export type FocusCourse = {
  courseSeasonCourseId: string
  seasonId: string
  seasonCode?: string
  seasonStatus?: string
  isCurrentSeason?: boolean
  sessionDates: readonly string[]
  startTime?: string
  lastClassDate?: string
}

export type AttendanceFocus = {
  courseId: string
  sessionDate: string
  seasonId: string
}

const missingTime = '99:99'

export function isOperatingSeasonStatus(status: string | undefined) {
  return status === 'enrolling' || status === 'active'
}

export function isAttendanceSeasonOpen(season: { status?: string; lastClassDate?: string }, today: string) {
  if (isOperatingSeasonStatus(season.status)) return true
  return season.status === 'completed' && typeof season.lastClassDate === 'string' && today <= season.lastClassDate
}

export function isWorkbenchSeasonStatus(status: string | undefined) {
  return !status || isOperatingSeasonStatus(status) || status === 'completed'
}

export function taipeiDateOffset(today: string, days: number) {
  const date = new Date(`${today}T12:00:00+08:00`)
  date.setUTCDate(date.getUTCDate() + days)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function lastSessionDate(sessionDates: readonly string[]) {
  return [...sessionDates].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort().at(-1) ?? ''
}

/** Keep a class on the coach workbench through its last session and the next-day makeup window. */
export function courseRemainsOnCoachDuty(sessionDates: readonly string[], today: string) {
  const last = lastSessionDate(sessionDates)
  if (!last) return false
  return last >= today || last === taipeiDateOffset(today, -1)
}

export function isWorkbenchSeasonVisible(
  season: { status?: string; lastClassDate?: string },
  today: string,
) {
  if (!season.status || isOperatingSeasonStatus(season.status)) return true
  if (season.status !== 'completed') return false
  if (!season.lastClassDate) return true
  return today <= season.lastClassDate || today === taipeiDateOffset(season.lastClassDate, 1)
}

export function isCarryoverSeasonStatus(status: string | undefined) {
  return status === 'completed'
}

export function carryoverSeasonLabel(seasonName?: string, seasonCode?: string) {
  if (seasonName?.trim()) return seasonName.trim()
  const match = /^(\d{4})-Q([1-4])$/.exec(seasonCode || '')
  if (!match) return '上一季'
  return `${match[1]} 第${['一', '二', '三', '四'][Number(match[2]) - 1]}季`
}

export function attendanceSeasonCaption(
  course: { isCurrentSeason?: boolean; seasonStatus?: string; seasonName?: string; lastClassDate?: string },
  today: string,
) {
  if (course.isCurrentSeason) return '目前招生'
  if (course.seasonStatus === 'completed' && (!course.lastClassDate || today <= course.lastClassDate)) {
    return course.seasonName?.trim() || '2026 第四季'
  }
  if (course.seasonStatus === 'completed') return '已結束'
  return '進行中的季度'
}

export function attendanceCourseOptionSuffix(
  course: { seasonStatus?: string; lastClassDate?: string },
  today: string,
) {
  if (course.seasonStatus !== 'completed') return ''
  if (!course.lastClassDate || today <= course.lastClassDate) return ''
  return '｜已結束'
}

export function coachAttendanceCourseVisible(
  course: { sessionDates: readonly string[] },
  today: string,
  isAdmin = false,
) {
  if (isAdmin) return true
  const last = lastSessionDate(course.sessionDates)
  return Boolean(last) && last >= today
}

/** Recruiting or in-progress seasons. Drafts and archived quarters are never the default. */
export function preferredOperatingSeasonId(seasons: readonly FocusSeason[]) {
  const operating = seasons.filter((season) => isOperatingSeasonStatus(season.status))
  return operating.find((season) => season.isCurrent)?.id
    ?? operating.find((season) => season.status === 'enrolling')?.id
    ?? [...operating].sort((left, right) => right.code.localeCompare(left.code))[0]?.id
    ?? ''
}

export function seasonsFromAttendanceCourses(courses: readonly FocusCourse[]): FocusSeason[] {
  const seasons = new Map<string, FocusSeason>()
  for (const course of courses) {
    if (seasons.has(course.seasonId)) continue
    seasons.set(course.seasonId, {
      id: course.seasonId,
      code: course.seasonCode || '',
      status: course.seasonStatus || 'active',
      isCurrent: Boolean(course.isCurrentSeason),
      lastClassDate: course.lastClassDate,
    })
  }
  return [...seasons.values()]
}

function byStartTime<T extends FocusCourse>(left: T, right: T) {
  return (left.startTime || missingTime).localeCompare(right.startTime || missingTime)
}

/** Open attendance on the operating season, preferring a session happening today. */
export function pickAttendanceFocus(courses: readonly FocusCourse[], today: string): AttendanceFocus {
  const seasons = seasonsFromAttendanceCourses(courses)
  const seasonId = preferredOperatingSeasonId(seasons)
  const operating = courses.filter((course) => isAttendanceSeasonOpen({ status: course.seasonStatus || 'active', lastClassDate: course.lastClassDate }, today))
  const todayCoursesAcrossOpenSeasons = operating.filter((course) => course.sessionDates.includes(today)).sort(byStartTime)
  if (todayCoursesAcrossOpenSeasons.length) {
    return { courseId: todayCoursesAcrossOpenSeasons[0].courseSeasonCourseId, sessionDate: today, seasonId: todayCoursesAcrossOpenSeasons[0].seasonId }
  }
  const inSeason = operating.filter((course) => course.seasonId === seasonId)
  const candidates = inSeason.length ? inSeason : operating
  const empty = { courseId: '', sessionDate: '', seasonId }
  if (!candidates.length) return empty

  const todayCourses = candidates.filter((course) => course.sessionDates.includes(today)).sort(byStartTime)
  if (todayCourses.length) {
    return { courseId: todayCourses[0].courseSeasonCourseId, sessionDate: today, seasonId: todayCourses[0].seasonId }
  }

  let upcoming: { course: FocusCourse; date: string } | null = null
  let recent: { course: FocusCourse; date: string } | null = null
  for (const course of candidates) {
    for (const date of course.sessionDates) {
      if (date >= today) {
        const earlier = !upcoming || date < upcoming.date || (date === upcoming.date && byStartTime(course, upcoming.course) < 0)
        if (earlier) upcoming = { course, date }
      } else if (!recent || date > recent.date) {
        recent = { course, date }
      }
    }
  }
  if (upcoming) return { courseId: upcoming.course.courseSeasonCourseId, sessionDate: upcoming.date, seasonId: upcoming.course.seasonId }
  if (recent) return { courseId: recent.course.courseSeasonCourseId, sessionDate: recent.date, seasonId: recent.course.seasonId }
  return { courseId: candidates[0].courseSeasonCourseId, sessionDate: candidates[0].sessionDates[0] ?? '', seasonId: candidates[0].seasonId }
}

export function preferredStudentSeasonId(seasons: readonly FocusSeason[], owns: (seasonId: string) => boolean) {
  const operating = seasons.filter((season) => isOperatingSeasonStatus(season.status))
  return operating.find((season) => season.status === 'active' && owns(season.id))?.id
    ?? operating.find((season) => season.isCurrent && owns(season.id))?.id
    ?? operating.find((season) => owns(season.id))?.id
    ?? operating.find((season) => season.isCurrent)?.id
    ?? operating.find((season) => season.status === 'enrolling')?.id
    ?? operating[0]?.id
    ?? ''
}

type DutyIdentity = {
  scheduledCoachId?: string
  actualCoachId?: string
  substituteCoachId?: string
  canRespondSubstitute?: boolean
}

export function isAssignedDuty(item: DutyIdentity, viewerId: string) {
  if (!viewerId) return false
  return item.scheduledCoachId === viewerId
    || item.actualCoachId === viewerId
    || item.substituteCoachId === viewerId
    || item.canRespondSubstitute === true
}
