import { courseTimetableName, courseTimetableTitlePhrases } from '@/lib/course-name'
import { displayCourseLocation, displayCourseTime } from '@/lib/course-sort'
import { toEnglishWebsiteText } from '@/lib/english-website'
import type { PublicPricingSummary } from '@/lib/public-course-presentation'

export type ScheduleBadgeSampleCourse = {
  name: string
  timetableName?: string
  classTime?: string
  location?: string
  meetingPoint?: string
  publicPricing?: Pick<PublicPricingSummary, 'kind' | 'sessionCount' | 'amountText'> | null
}

export type ScheduleBadgeSampleTone = 'beginner' | 'elite' | 'advanced'

/** Same level colors as the public timetable card, based on the class name being edited. */
export function scheduleBadgeSampleTone(name: string): ScheduleBadgeSampleTone {
  if (name.includes('初心') || name.includes('初階') || name.includes('初阶')) return 'beginner'
  if (name.includes('PB')) return 'elite'
  return 'advanced'
}

function localize(value: string, english: boolean) {
  if (!value) return ''
  return english ? toEnglishWebsiteText(value) : value.replaceAll('周', '週')
}

function pricingLine(pricing: ScheduleBadgeSampleCourse['publicPricing'], english: boolean) {
  if (!pricing) return ''
  if (pricing.kind === 'ended') return english ? 'No upcoming sessions' : '本期已無新課次'
  return english
    ? `${pricing.sessionCount} left · est. ${pricing.amountText}`
    : `剩餘 ${pricing.sessionCount} 堂 · 估算 ${pricing.amountText}`
}

/**
 * The admin sample uses the class open in the editor, with the same timetable
 * label, time, place, and pricing line as that class's public schedule card.
 * Phrase breaks come from courseTimetableTitlePhrases, so a wrap keeps whole
 * phrases together and never leaves one character on the next line.
 */
export function scheduleBadgeSampleCard(course: ScheduleBadgeSampleCourse, english = false) {
  const name = course.name.trim()
  const title = localize(courseTimetableName(name, course.timetableName), english)
  const time = localize(displayCourseTime(course.classTime ?? ''), english)
  const location = localize(displayCourseLocation(course.location ?? ''), english)
  const meetingPoint = localize((course.meetingPoint ?? '').trim(), english)
  const place = location || meetingPoint ? `${location} · ${meetingPoint}` : ''
  return {
    tone: scheduleBadgeSampleTone(name),
    title,
    phrases: title ? courseTimetableTitlePhrases(title) : [],
    time,
    place,
    pricing: pricingLine(course.publicPricing, english),
  }
}
