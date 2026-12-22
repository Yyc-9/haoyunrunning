import { supplementalCourseTemplates } from '@/lib/course-template-supplements'
import { allCourses, coachProfiles } from '@/lib/goodluck-data'
import { isRetiredSignupUrl, officialSignupUrl } from '@/lib/public-course-presentation'
import { coachPublicProfileToCoach, getStaticCoachKey, type CoachPublicProfileMap } from '@/lib/coach-profiles'
import { compareCourses, normalizeCourseLocation } from '@/lib/course-sort'
import type { ScheduleBadge } from '@/lib/schedule-badge'
import type { CourseOverride } from '@/lib/site-content'

export type ManagedCourse = Omit<(typeof allCourses)[number], 'slug'> & {
  slug: string
  timetableName?: string
  scheduleBadge?: ScheduleBadge
  displayOrder?: number
  seasonCode?: string
  seasonId?: string
  lateJoin?: boolean
}

const legacyTargetAudiences = new Set([
  '適合業餘跑者、目標賽事備賽者、追求 PB 的進階與菁英跑者。',
  '適合沒有跑步經驗、久未運動，或擔心跟不上一般跑班的跑者；不需要配速門檻。',
  '適合新手小白、剛開始規律跑步、想安全建立基礎的跑者。',
])

export function isLegacyCourseTargetAudience(value: string | undefined) {
  return Boolean(value && legacyTargetAudiences.has(value))
}

export function applyCourseOverrides(
  courseOverrides: Record<string, CourseOverride>,
  options: { includeInactive?: boolean; coachProfiles?: CoachPublicProfileMap; onlyConfigured?: boolean } = {}
) {
  const configuredSlugs = Object.keys(courseOverrides)
  const slugs = options.onlyConfigured
    ? configuredSlugs
    : [...new Set([...allCourses.map((course) => course.slug), ...configuredSlugs])]

  return slugs
    .map((slug) => {
      const override = courseOverrides[slug]
      const course = allCourses.find((item) => item.slug === slug)
        ?? allCourses.find((item) => item.slug === override?.templateSlug)
        ?? supplementalCourseTemplates[override?.templateSlug || '']
        ?? supplementalCourseTemplates[slug]
        ?? allCourses[0]
      if (!course) return null

      const defaultCoachKeys = (course.coaches ?? []).map(getStaticCoachKey).filter((key): key is string => Boolean(key))
      const requestedCoachKeys = override?.coachKeys?.length ? override.coachKeys : defaultCoachKeys
      const resolvedCoaches = requestedCoachKeys
        .map((coachKey) => {
          const publicProfile = options.coachProfiles?.[coachKey]
          if (publicProfile) return publicProfile.published ? coachPublicProfileToCoach(publicProfile) : null
          return coachProfiles[coachKey as keyof typeof coachProfiles]
        })
        .filter((coach): coach is NonNullable<typeof coach> => Boolean(coach))
      const hasPublicProfiles = requestedCoachKeys.some((coachKey) => Boolean(options.coachProfiles?.[coachKey]))
      const coaches = hasPublicProfiles ? resolvedCoaches : course.coaches
      const coach = coaches?.[0] ?? course.coach

      if (!override) {
        const location = normalizeCourseLocation(course.location)
        return { ...course, location, city: location, coach, coaches, notSuitableFor: [] as string[] }
      }

      const name = override.name || course.name
      const weekday = override.weekday || course.weekday
      const location = normalizeCourseLocation(override.location || course.location)
      const period = override.period || course.period
      const classTime = override.classTime || course.classTime
      const meetingPoint = override.meetingPoint || course.meetingPoint
      const focus = override.focus || course.focus
      const feeNote = override.feeNote || course.feeNote
      const campaignLabel = override.customCampaignLabel || override.campaignLabel || course.campaignLabel
      const slogan = override.slogan || course.slogan
      const benefits = override.benefits?.length ? override.benefits : course.benefits
      const suitableFor = override.suitableFor?.length ? override.suitableFor : course.suitableFor
      const enrollmentNote = override.enrollmentNote ?? course.enrollmentNote
      const targetAudience = override.targetAudience && !isLegacyCourseTargetAudience(override.targetAudience)
        ? override.targetAudience
        : course.targetAudience
      const rawSignupUrl = override.signupUrl || (slug === course.slug ? course.signupUrl : '')
      const signupUrl = !rawSignupUrl || isRetiredSignupUrl(rawSignupUrl) ? officialSignupUrl(slug) : rawSignupUrl

      return {
        ...course,
        ...override,
        slug,
        name,
        title: override.name || course.title,
        weekday,
        location,
        city: location,
        period,
        classTime,
        time: classTime,
        meetingPoint,
        focus,
        trainingGoal: focus,
        trainingGoals: focus ? [focus] : course.trainingGoals,
        feeNote,
        priceNote: feeNote,
        campaignLabel,
        slogan,
        benefits,
        trainingItems: override.trainingItems ?? course.trainingItems,
        suitableFor,
        enrollmentNote,
        signupUrl,
        coach,
        coaches,
        targetAudience,
        notSuitableFor: [] as string[],
      }
    })
    .filter((course): course is ManagedCourse => Boolean(course))
    .filter((course) => options.includeInactive || courseOverrides[course.slug]?.active !== false)
    .sort(compareCourses)
}
