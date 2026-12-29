import 'server-only'
import { unstable_cache } from 'next/cache'
import { cache } from 'react'
import { coachPublicProfilesFromRows, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import { applyCourseSeasonToContent } from '@/lib/course-seasons'
import { getCurrentCourseSeason, getLateJoinCourseSeason } from '@/lib/course-seasons-server'
import { filterLateJoinOverrides, remainingLateJoinCourseSlugs } from '@/lib/late-join'
import { loadPublicSeatCounts } from '@/lib/managed-courses-server'
import { presentCourseOverrides, presentPublicContent } from '@/lib/public-course-presentation'
import {
  HOME_HERO_SLIDES_TAG,
  PUBLIC_SITE_CONTENT_REVALIDATE_SECONDS,
  PUBLIC_SITE_CONTENT_TAG,
} from '@/lib/public-site-cache'
import { siteContentFromRows } from '@/lib/site-content'
import { supabaseAdmin } from '@/lib/supabase-server'
import { displayTaipeiSpellingDeep } from '@/lib/taipei-display'

async function loadPublicSiteContent() {
  if (!supabaseAdmin) throw new Error('Public content database is unavailable')
  const [{ data, error }, currentSeason, lateJoinSeason, { data: coachRows, error: coachError }] = await Promise.all([
    supabaseAdmin.from('site_content').select('key, value').in('key', [
      'hero_slides', 'home_activities', 'seasonal_update', 'course_overrides',
      'brand_content', 'home_content', 'about_content', 'courses_page_content',
      'testimonials_content', 'team_content', 'achievements_content', 'anniversary_content', 'page_media',
    ]),
    getCurrentCourseSeason(),
    getLateJoinCourseSeason(),
    supabaseAdmin.from('coach_public_profiles').select('*'),
  ])
  if (error) throw error
  if (coachError) throw coachError
  if (!data?.length || !coachRows?.length) throw new Error('Published content is incomplete')
  const seatCounts = currentSeason ? await loadPublicSeatCounts(currentSeason.id) : {}
  const published = applyCourseSeasonToContent(siteContentFromRows(data), currentSeason)
  const content = currentSeason
    ? presentPublicContent(published, currentSeason.courseBillingConfigs, currentSeason.courseCapacities, seatCounts)
    : displayTaipeiSpellingDeep(published)
  const remainingSlugs = lateJoinSeason ? remainingLateJoinCourseSlugs(lateJoinSeason) : []
  const lateJoinSeatCounts = lateJoinSeason && remainingSlugs.length
    ? await loadPublicSeatCounts(lateJoinSeason.id)
    : {}
  const lateJoinCourseOverrides = lateJoinSeason && remainingSlugs.length
    ? displayTaipeiSpellingDeep(presentCourseOverrides(
      filterLateJoinOverrides(lateJoinSeason.courseOverrides, remainingSlugs),
      lateJoinSeason.courseBillingConfigs,
      lateJoinSeason.courseCapacities,
      lateJoinSeatCounts,
      new Date(),
      lateJoinSeason.code,
    ))
    : {}
  return {
    content: {
      ...content,
      coachProfiles: displayTaipeiSpellingDeep(coachPublicProfilesFromRows(coachRows as CoachPublicProfileRow[])),
    },
    currentSeason: currentSeason ? { id: currentSeason.id, code: currentSeason.code, name: currentSeason.name } : null,
    lateJoinSeason: lateJoinSeason && remainingSlugs.length
      ? { id: lateJoinSeason.id, code: lateJoinSeason.code, name: lateJoinSeason.name }
      : null,
    lateJoinCourseOverrides,
    source: 'database' as const,
  }
}

// Cache published public content across requests. Never store a failed load.
const getCachedPublicSiteContent = unstable_cache(
  loadPublicSiteContent,
  ['public-site-content'],
  {
    tags: [PUBLIC_SITE_CONTENT_TAG, HOME_HERO_SLIDES_TAG],
    revalidate: PUBLIC_SITE_CONTENT_REVALIDATE_SECONDS,
  },
)

export const getPublicSiteContent = cache(async () => getCachedPublicSiteContent())
