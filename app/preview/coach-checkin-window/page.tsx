import type { Metadata } from 'next'
import { Suspense } from 'react'
import CoachCheckinWindowPreviewClient from './CoachCheckinWindowPreviewClient'

export const metadata: Metadata = {
  title: '教練簽到時間預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CoachCheckinWindowPreviewPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm font-semibold text-apple-gray-600">正在載入預覽</p>}>
      <CoachCheckinWindowPreviewClient />
    </Suspense>
  )
}
