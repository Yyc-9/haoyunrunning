type SeasonSchedule = {
  status: string
  endsOn?: string
  courseBillingConfigs?: Record<string, { sessionDates?: string[] } | undefined>
}

function taipeiDateKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

/** Last scheduled class date in the quarter, falling back to the season end date. */
export function seasonLastClassDate(season: Pick<SeasonSchedule, 'endsOn' | 'courseBillingConfigs'>) {
  const sessionDates = Object.values(season.courseBillingConfigs ?? {})
    .flatMap((config) => Array.isArray(config?.sessionDates) ? config.sessionDates : [])
    .filter((date): date is string => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort()
  return sessionDates.at(-1) || season.endsOn || ''
}

export function seasonHasUnfinishedClasses(
  season: Pick<SeasonSchedule, 'endsOn' | 'courseBillingConfigs'>,
  today = taipeiDateKey(),
) {
  const lastClassDate = seasonLastClassDate(season)
  return Boolean(lastClassDate) && today <= lastClassDate
}

/**
 * Publishing the next quarter often marks the previous one completed while classes
 * are still running. Coaches keep attendance until that quarter's last class.
 * Archived quarters, and completed quarters whose last class has passed, stay read-only.
 */
export function coachSeasonIsReadOnly(season: SeasonSchedule, today = taipeiDateKey()) {
  if (season.status === 'archived') return true
  if (season.status === 'completed') return !seasonHasUnfinishedClasses(season, today)
  return false
}

export function coachCanAccessSeasonAttendance(
  season: SeasonSchedule,
  options: { isAdmin?: boolean; today?: string } = {},
) {
  const today = options.today ?? taipeiDateKey()
  if (season.status === 'draft' || season.status === 'archived') return false
  if (season.status === 'enrolling' || season.status === 'active') return true
  if (season.status === 'completed') {
    if (options.isAdmin) return true
    return seasonHasUnfinishedClasses(season, today)
  }
  return false
}

export function coachSeasonAllowsFormalAccess(season: SeasonSchedule, today = taipeiDateKey()) {
  if (season.status === 'active' || season.status === 'enrolling') return true
  return season.status === 'completed' && seasonHasUnfinishedClasses(season, today)
}
