import type { Metadata } from 'next'
import CourseDataPreviewClient from './CourseDataPreviewClient'

export const metadata: Metadata = {
  title: '課程資料預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CourseDataPreviewPage() {
  return <CourseDataPreviewClient />
}
