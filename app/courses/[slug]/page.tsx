import { redirect } from 'next/navigation'
import CourseDetailClient from './CourseDetailClient'
import { allCourses } from '@/lib/goodluck-data'
import { getManagedCourses } from '@/lib/managed-courses-server'
import { coursePublicPath, coursePublicSlug, courseStorageSlug } from '@/lib/public-course-slugs'
import { displayTaipeiSpelling, displayTaipeiSpellingDeep } from '@/lib/taipei-display'

type CourseDetailPageProps = {
  params: Promise<{
    slug: string
  }>
}

export function generateStaticParams() {
  return allCourses.map((course) => ({
    slug: course.slug,
  }))
}

export async function generateMetadata({ params }: CourseDetailPageProps) {
  const { slug } = await params
  const course = (await getManagedCourses({ includeInactive: true })).find((item) => item.slug === courseStorageSlug(slug))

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
    alternates: { canonical: coursePublicPath(course.slug) },
    openGraph: {
      title: `${displayTaipeiSpelling(course.title)} - 好運跑班`,
      description: displayTaipeiSpelling(course.slogan),
      url: coursePublicPath(course.slug),
    },
  }
}

export default async function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { slug } = await params
  if (coursePublicSlug(slug) !== slug) redirect(coursePublicPath(slug))
  const course = (await getManagedCourses()).find((item) => item.slug === courseStorageSlug(slug))

  return <CourseDetailClient course={course ? displayTaipeiSpellingDeep(course) : null} />
}
