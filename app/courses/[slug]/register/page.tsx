import { redirect } from 'next/navigation'
import { allCourses } from '@/lib/goodluck-data'
import { getPublicCourseBySlug } from '@/lib/managed-courses-server'
import CourseRegistrationClient from './CourseRegistrationClient'
import { getPublicRegistrationSnapshot } from '@/lib/public-registration-server'
import { coursePublicPath, coursePublicSlug, courseStorageSlug } from '@/lib/public-course-slugs'
import { displayTaipeiSpelling } from '@/lib/taipei-display'

type CourseRegistrationPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ season?: string }>
}

export function generateStaticParams() {
  return allCourses.map((course) => ({ slug: course.slug }))
}

function requestedSeason(value: string | string[] | undefined) {
  return typeof value === 'string' ? value.trim() : ''
}

export async function generateMetadata({ params, searchParams }: CourseRegistrationPageProps) {
  const { slug } = await params
  const seasonCode = requestedSeason((await searchParams).season)
  const course = await getPublicCourseBySlug(courseStorageSlug(slug), seasonCode)
  const courseName = displayTaipeiSpelling(course?.name ?? '')
  return {
    title: course ? `${courseName}報名 - 好運跑班` : '課程報名 - 好運跑班',
    description: course ? `在好運網站填寫 ${courseName} 報名資料並查看匯款核對狀態。` : '好運跑班課程報名。',
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function CourseRegistrationPage({ params, searchParams }: CourseRegistrationPageProps) {
  const { slug } = await params
  const seasonCode = requestedSeason((await searchParams).season)
  if (coursePublicSlug(slug) !== slug) redirect(coursePublicPath(slug, '/register', seasonCode))
  const storageSlug = courseStorageSlug(slug)
  const snapshot = await getPublicRegistrationSnapshot(storageSlug, seasonCode)
  return (
    <CourseRegistrationClient
      slug={storageSlug}
      seasonCode={seasonCode}
      initialAvailability={snapshot?.availability ?? null}
      initialPricingOptions={snapshot?.pricingOptions ?? null}
    />
  )
}
