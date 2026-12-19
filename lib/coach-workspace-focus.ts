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
  return !status || isOperatingSeasonStatus(status)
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
