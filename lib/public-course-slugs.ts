/**
 * Public URLs for classes whose stored slug no longer matches the class.
 * Storage slugs stay the database key so existing enrollments are unchanged.
 * Old public URLs redirect to the new ones and still open the same class.
 */
export const COURSE_SLUG_REDIRECTS = {
  'hsinchu-beginner-tuesday': 'xinzhuang-beginner-thursday',
  'zhubei-night-run-monday-3': 'hsinchu-mixed-training-tuesday',
} as const

export type StoredCourseSlug = keyof typeof COURSE_SLUG_REDIRECTS

const publicToStored = new Map<string, string>(
  Object.entries(COURSE_SLUG_REDIRECTS).map(([stored, publicSlug]) => [publicSlug, stored]),
)

export function coursePublicSlug(slug: string) {
  return COURSE_SLUG_REDIRECTS[slug as StoredCourseSlug] ?? slug
}

export function courseStorageSlug(slug: string) {
  return publicToStored.get(slug) ?? slug
}

export function coursePublicPath(slug: string, suffix = '', seasonCode = '') {
  const path = `/courses/${coursePublicSlug(slug)}${suffix}`
  return seasonCode ? `${path}?season=${encodeURIComponent(seasonCode)}` : path
}

export function coursePublicAuthPath(slug: string, suffix = '', seasonCode = '') {
  const path = coursePublicPath(slug, suffix, seasonCode)
  return `${path}${path.includes('?') ? '&' : '?'}auth=login`
}
