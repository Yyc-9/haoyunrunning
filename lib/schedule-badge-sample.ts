import { courseTimetableName, courseTimetableTitlePhrases } from '@/lib/course-name'
import { toEnglishWebsiteText } from '@/lib/english-website'

export type ScheduleBadgeSampleCourse = {
  name: string
  timetableName?: string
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

/**
 * The admin sample shows only the timetable name of the class being edited.
 * Phrase breaks come from courseTimetableTitlePhrases, so a wrap keeps whole
 * phrases together and never leaves one character on the next line.
 */
export function scheduleBadgeSampleCard(course: ScheduleBadgeSampleCourse, english = false) {
  const name = course.name.trim()
  const title = localize(courseTimetableName(name, course.timetableName), english)
  return {
    tone: scheduleBadgeSampleTone(name),
    title,
    phrases: title ? courseTimetableTitlePhrases(title) : [],
  }
}
