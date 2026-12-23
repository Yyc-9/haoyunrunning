import type { Metadata } from 'next'
import { Suspense } from 'react'
import CoachCalendarWorkbenchPreviewClient from './CoachCalendarWorkbenchPreviewClient'

export const metadata: Metadata = {
  title: '教練日曆工作台預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CoachCalendarWorkbenchPreviewPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm font-semibold text-apple-gray-600">正在載入預覽</p>}>
      <CoachCalendarWorkbenchPreviewClient />
    </Suspense>
  )
}
