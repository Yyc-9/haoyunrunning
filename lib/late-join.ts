import type { CourseBillingConfig } from '@/lib/course-pricing'
import type { CourseSeason, CourseSeasonStatus } from '@/lib/course-seasons'

export type LateJoinSeasonLike = Pick<CourseSeason, 'id' | 'code' | 'name' | 'status' | 'isCurrent'> & {
  courseBillingConfigs?: Record<string, Pick<CourseBillingConfig, 'sessionDates' | 'scheduleReady'> | undefined>
  courseOverrides?: Record<string, { active?: boolean } | undefined>
}

export function taipeiDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** A class is still joinable through its last session date in Taipei. */
export function courseHasUpcomingSessions(sessionDates: readonly string[] | undefined, today = taipeiDateKey()) {
  return (sessionDates ?? []).some((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today)
}

export function isLateJoinSeasonStatus(status: CourseSeasonStatus) {
  return status === 'completed'
}

/**
 * Previous completed quarter that still has unfinished classes.
 * Archived quarters never qualify, and the current public season stays separate.
 */
export function pickLateJoinSeason<T extends LateJoinSeasonLike>(
  seasons: readonly T[],
  currentSeason: Pick<CourseSeason, 'id' | 'code'> | null,
  now = new Date(),
): T | null {
  const today = taipeiDateKey(now)
  const currentCode = currentSeason?.code ?? ''
  return [...seasons]
    .filter((season) => (
      isLateJoinSeasonStatus(season.status)
      && !season.isCurrent
      && season.id !== currentSeason?.id
      && (!currentCode || season.code < currentCode)
    ))
    .sort((left, right) => right.code.localeCompare(left.code))
    .find((season) => remainingLateJoinCourseSlugs(season, today).length > 0) ?? null
}

export function remainingLateJoinCourseSlugs(
  season: LateJoinSeasonLike,
  today = taipeiDateKey(),
) {
  return Object.entries(season.courseBillingConfigs ?? {})
    .filter(([slug, config]) => {
      if (season.courseOverrides?.[slug]?.active === false) return false
      if (config?.scheduleReady === false) return false
      return courseHasUpcomingSessions(config?.sessionDates, today)
    })
    .map(([slug]) => slug)
}

export function filterLateJoinOverrides<T>(
  overrides: Record<string, T>,
  remainingSlugs: readonly string[],
) {
  const allowed = new Set(remainingSlugs)
  return Object.fromEntries(Object.entries(overrides).filter(([slug]) => allowed.has(slug)))
}
