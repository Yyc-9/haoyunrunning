import type { Metadata } from 'next'
import { Suspense } from 'react'
import RegistrationChannelPreviewClient from './RegistrationChannelPreviewClient'

export const metadata: Metadata = {
  title: '新生報名渠道預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function RegistrationChannelPreviewPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm font-semibold text-apple-gray-600">正在載入預覽</p>}>
      <RegistrationChannelPreviewClient />
    </Suspense>
  )
}
