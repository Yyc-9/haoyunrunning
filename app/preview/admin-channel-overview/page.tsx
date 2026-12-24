import type { Metadata } from 'next'
import AdminChannelOverviewPreviewClient from './AdminChannelOverviewPreviewClient'

export const metadata: Metadata = {
  title: '總覽報名渠道統計預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function AdminChannelOverviewPreviewPage() {
  return <AdminChannelOverviewPreviewClient />
}
