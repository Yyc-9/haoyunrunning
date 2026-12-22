import { redirect } from 'next/navigation'
import CourseDetailClient from './CourseDetailClient'
import { allCourses } from '@/lib/goodluck-data'
import { getPublicCourseBySlug } from '@/lib/managed-courses-server'
import { coursePublicPath, coursePublicSlug, courseStorageSlug } from '@/lib/public-course-slugs'
import { displayTaipeiSpelling, displayTaipeiSpellingDeep } from '@/lib/taipei-display'

type CourseDetailPageProps = {
  params: Promise<{
    slug: string
  }>
  searchParams: Promise<{
    season?: string
  }>
}

export function generateStaticParams() {
  return allCourses.map((course) => ({
    slug: course.slug,
  }))
}

function requestedSeason(value: string | string[] | undefined) {
  return typeof value === 'string' ? value.trim() : ''
}

export async function generateMetadata({ params, searchParams }: CourseDetailPageProps) {
  const { slug } = await params
  const seasonCode = requestedSeason((await searchParams).season)
  const course = await getPublicCourseBySlug(courseStorageSlug(slug), seasonCode)

  if (!course) {
    return {
      title: '課程不存在 - 好運跑班',
      description: '找不到指定的好運跑班課程。',
    }
  }

  return {
    title: course.slug === 'hsinchu-beginner-tuesday-2'
      ? '新竹市初階跑步班｜週二晚間｜好運跑班'
      : `${displayTaipeiSpelling(course.title)} - 好運跑班`,
    description: displayTaipeiSpelling(course.slogan),
    alternates: { canonical: coursePublicPath(course.slug, '', course.lateJoin ? course.seasonCode : '') },
    openGraph: {
      title: `${displayTaipeiSpelling(course.title)} - 好運跑班`,
      description: displayTaipeiSpelling(course.slogan),
      url: coursePublicPath(course.slug, '', course.lateJoin ? course.seasonCode : ''),
    },
  }
}

export default async function CourseDetailPage({ params, searchParams }: CourseDetailPageProps) {
  const { slug } = await params
  const seasonCode = requestedSeason((await searchParams).season)
  if (coursePublicSlug(slug) !== slug) redirect(coursePublicPath(slug, '', seasonCode))
  const course = await getPublicCourseBySlug(courseStorageSlug(slug), seasonCode)

  return <CourseDetailClient course={course ? displayTaipeiSpellingDeep(course) : null} />
}
