import 'server-only'
import { SEAT_HOLDING_STATUSES, courseSeatAvailability } from '@/lib/course-capacity'
import { COURSE_CAPACITY, type CourseAvailability } from '@/lib/course-registration'
import { getCoursePricingOptions, type CoursePricingOptions } from '@/lib/course-pricing'
import { resolveEnrollmentCourse } from '@/lib/managed-courses-server'
import { supabaseAdmin } from '@/lib/supabase-server'

export async function getPublicRegistrationSnapshot(courseSlug: string, seasonCode = ''): Promise<{
  availability: CourseAvailability
  pricingOptions: CoursePricingOptions
} | null> {
  if (!supabaseAdmin || !courseSlug) return null

  const resolved = await resolveEnrollmentCourse(courseSlug, seasonCode)
  if (!resolved) return null
  const { season: currentSeason } = resolved

  const [paidResult, pendingReviewResult, registeredResult] = await Promise.all([
    supabaseAdmin
      .from('signup_leads')
      .select('id', { count: 'exact', head: true })
      .eq('source', 'course_payment')
      .eq('season_id', currentSeason.id)
      .eq('course_slug', courseSlug)
      .eq('status', 'approved'),
    supabaseAdmin
      .from('signup_leads')
      .select('id', { count: 'exact', head: true })
      .eq('source', 'course_payment')
      .eq('season_id', currentSeason.id)
      .eq('course_slug', courseSlug)
      .eq('status', 'pending_review'),
    supabaseAdmin.from('signup_leads').select('id', { count: 'exact', head: true })
      .eq('source', 'course_payment').eq('season_id', currentSeason.id).eq('course_slug', courseSlug)
      .in('status', [...SEAT_HOLDING_STATUSES]).eq('registration_status', 'active'),
  ])

  if (paidResult.error || pendingReviewResult.error || registeredResult.error) return null

  const capacity = currentSeason.courseCapacities[courseSlug] ?? COURSE_CAPACITY
  try {
    return {
      availability: {
        courseSlug,
        capacity,
        paidCount: paidResult.count ?? 0,
        pendingReviewCount: pendingReviewResult.count ?? 0,
        ...courseSeatAvailability(capacity, registeredResult.count ?? 0),
      },
      pricingOptions: getCoursePricingOptions(currentSeason.courseBillingConfigs[courseSlug]),
    }
  } catch {
    return null
  }
}
