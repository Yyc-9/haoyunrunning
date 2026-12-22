import type { Metadata } from 'next'
import { Suspense } from 'react'
import CoachCheckinRollCallPreviewClient from './CoachCheckinRollCallPreviewClient'

export const metadata: Metadata = {
  title: '教練點名跳轉預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CoachCheckinRollCallPreviewPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm font-semibold text-apple-gray-600">正在載入預覽</p>}>
      <CoachCheckinRollCallPreviewClient />
    </Suspense>
  )
}
