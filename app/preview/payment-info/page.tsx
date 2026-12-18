import type { Metadata } from 'next'
import PaymentInfoPreviewClient from './PaymentInfoPreviewClient'

export const metadata: Metadata = {
  title: '匯款資料預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function PaymentInfoPreviewPage() {
  return <PaymentInfoPreviewClient />
}
