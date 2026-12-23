import type { Metadata } from 'next'
import CoachQ4CheckinPreviewClient from './CoachQ4CheckinPreviewClient'

export const metadata: Metadata = {
  title: '第四季剩餘課程簽到預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CoachQ4CheckinPreviewPage() {
  return <CoachQ4CheckinPreviewClient />
}
