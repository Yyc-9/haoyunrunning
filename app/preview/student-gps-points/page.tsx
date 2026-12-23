import type { Metadata } from 'next'
import { Suspense } from 'react'
import StudentGpsPointsPreviewClient from './StudentGpsPointsPreviewClient'

export const metadata: Metadata = {
  title: '學員 GPS 打卡積分預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function StudentGpsPointsPreviewPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm font-semibold text-apple-gray-600">正在載入預覽</p>}>
      <StudentGpsPointsPreviewClient />
    </Suspense>
  )
}
