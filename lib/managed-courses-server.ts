import 'server-only'

import { coachPublicProfilesFromRows, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import { isActiveEnrollment, SEAT_HOLDING_STATUSES } from '@/lib/course-capacity'
import { getCurrentCourseSeason } from '@/lib/course-seasons-server'
import { applyCourseOverrides } from '@/lib/managed-courses'
import { presentCourseOverrides } from '@/lib/public-course-presentation'
import { supabaseAdmin } from '@/lib/supabase-server'

export async function getManagedCourses(options: { includeInactive?: boolean } = {}) {
  if (!supabaseAdmin) return applyCourseOverrides({}, options)

  const [currentSeason, { data: coachRows, error: coachError }] = await Promise.all([
    getCurrentCourseSeason(),
    supabaseAdmin
      .from('coach_public_profiles')
      .select('*'),
  ])

  if (!currentSeason) return []

  if (coachError) console.error('Load managed course coach profiles error:', coachError)
  const seatCounts = await loadPublicSeatCounts(currentSeason.id)
  return applyCourseOverrides(presentCourseOverrides(
    currentSeason.courseOverrides,
    currentSeason.courseBillingConfigs,
    currentSeason.courseCapacities,
    seatCounts,
  ), {
    ...options,
    onlyConfigured: true,
    coachProfiles: coachPublicProfilesFromRows(coachRows as CoachPublicProfileRow[] | null),
  })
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
