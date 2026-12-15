import type { Metadata } from 'next'
import ScheduleBadgePreviewClient from './ScheduleBadgePreviewClient'

export const metadata: Metadata = {
  title: '課表角標預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function ScheduleBadgePreviewPage() {
  return <ScheduleBadgePreviewClient />
}
