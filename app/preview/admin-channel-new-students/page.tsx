import type { Metadata } from 'next'
import AdminChannelNewStudentsPreviewClient from './AdminChannelNewStudentsPreviewClient'

export const metadata: Metadata = {
  title: '總覽新生渠道轉化率預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function AdminChannelNewStudentsPreviewPage() {
  return <AdminChannelNewStudentsPreviewClient />
}
