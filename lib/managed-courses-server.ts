import 'server-only'

import { coachPublicProfilesFromRows, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import { isActiveEnrollment, SEAT_HOLDING_STATUSES } from '@/lib/course-capacity'
import { getCurrentCourseSeason, getLateJoinCourseSeason, resolveEnrollmentSeason } from '@/lib/course-seasons-server'
import type { CourseSeason } from '@/lib/course-seasons'
import { filterLateJoinOverrides, remainingLateJoinCourseSlugs } from '@/lib/late-join'
import { applyCourseOverrides, type ManagedCourse } from '@/lib/managed-courses'
import { presentCourseOverrides } from '@/lib/public-course-presentation'
import { supabaseAdmin } from '@/lib/supabase-server'

function withSeasonMeta(courses: ManagedCourse[], season: CourseSeason, lateJoin: boolean) {
  return courses.map((course) => ({
    ...course,
    seasonCode: season.code,
    seasonId: season.id,
    lateJoin,
  }))
}

async function loadCoachProfiles() {
  if (!supabaseAdmin) return { coachRows: null as CoachPublicProfileRow[] | null, coachError: null }
  const { data: coachRows, error: coachError } = await supabaseAdmin
    .from('coach_public_profiles')
    .select('*')
  return { coachRows: coachRows as CoachPublicProfileRow[] | null, coachError }
}

function presentSeasonCourses(
  season: CourseSeason,
  coachRows: CoachPublicProfileRow[] | null,
  seatCounts: Record<string, number>,
  options: { includeInactive?: boolean; lateJoin?: boolean; remainingSlugs?: readonly string[] } = {},
) {
  const overrides = options.remainingSlugs
    ? filterLateJoinOverrides(season.courseOverrides, options.remainingSlugs)
    : season.courseOverrides
  return withSeasonMeta(applyCourseOverrides(presentCourseOverrides(
    overrides,
    season.courseBillingConfigs,
    season.courseCapacities,
    seatCounts,
    new Date(),
    options.lateJoin ? season.code : '',
  ), {
    includeInactive: options.includeInactive,
    onlyConfigured: true,
    coachProfiles: coachPublicProfilesFromRows(coachRows),
  }), season, options.lateJoin === true)
}

export async function getManagedCourses(options: { includeInactive?: boolean } = {}) {
  if (!supabaseAdmin) return applyCourseOverrides({}, options)

  const [currentSeason, { coachRows, coachError }] = await Promise.all([
    getCurrentCourseSeason(),
    loadCoachProfiles(),
  ])

  if (!currentSeason) return []

  if (coachError) console.error('Load managed course coach profiles error:', coachError)
  const seatCounts = await loadPublicSeatCounts(currentSeason.id)
  return presentSeasonCourses(currentSeason, coachRows, seatCounts, options)
}

export async function getLateJoinManagedCourses(options: { includeInactive?: boolean } = {}) {
  if (!supabaseAdmin) return []

  const [lateJoinSeason, { coachRows, coachError }] = await Promise.all([
    getLateJoinCourseSeason(),
    loadCoachProfiles(),
  ])
  if (!lateJoinSeason) return []
  if (coachError) console.error('Load late-join course coach profiles error:', coachError)

  const remainingSlugs = remainingLateJoinCourseSlugs(lateJoinSeason)
  if (remainingSlugs.length === 0) return []
  const seatCounts = await loadPublicSeatCounts(lateJoinSeason.id)
  return presentSeasonCourses(lateJoinSeason, coachRows, seatCounts, {
    ...options,
    lateJoin: true,
    remainingSlugs,
  })
}

export async function resolveEnrollmentCourse(courseSlug: string, seasonCode = '') {
  const resolved = await resolveEnrollmentSeason(seasonCode)
  if (!resolved) return null
  const { season, lateJoin } = resolved
  if (lateJoin && !remainingLateJoinCourseSlugs(season).includes(courseSlug)) return null
  if (!season.courseOverrides[courseSlug] || season.courseOverrides[courseSlug]?.active === false) return null

  const { coachRows } = await loadCoachProfiles()
  const seatCounts = await loadPublicSeatCounts(season.id)
  const course = presentSeasonCourses(season, coachRows, seatCounts, {
    lateJoin,
    remainingSlugs: lateJoin ? [courseSlug] : undefined,
  }).find((item) => item.slug === courseSlug) ?? null
  if (!course) return null
  return { season, lateJoin, course }
}

export async function getPublicCourseBySlug(slug: string, seasonCode = '') {
  if (!seasonCode) {
    return (await getManagedCourses()).find((course) => course.slug === slug) ?? null
  }

  const currentSeason = await getCurrentCourseSeason()
  if (currentSeason?.code === seasonCode) {
    return (await getManagedCourses()).find((course) => course.slug === slug) ?? null
  }

  return (await getLateJoinManagedCourses()).find((course) => (
    course.slug === slug && course.seasonCode === seasonCode
  )) ?? null
}

export async function loadPublicSeatCounts(seasonId: string) {
  if (!supabaseAdmin) return {}
  const { data, error } = await supabaseAdmin
    .from('signup_leads')
    .select('course_slug, status, registration_status')
    .eq('source', 'course_payment')
    .eq('season_id', seasonId)
  if (error || !data) return {}
  const counts: Record<string, number> = {}
  for (const row of data) {
    const slug = typeof row.course_slug === 'string' ? row.course_slug : ''
    if (!slug || !isActiveEnrollment(row) || !(SEAT_HOLDING_STATUSES as readonly string[]).includes(String(row.status))) continue
    counts[slug] = (counts[slug] ?? 0) + 1
  }
  return counts
}
