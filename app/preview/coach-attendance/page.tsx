import type { Metadata } from 'next'
import CoachAttendancePreviewClient from './CoachAttendancePreviewClient'

export const metadata: Metadata = {
  title: '教練出勤預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CoachAttendancePreviewPage() {
  return <CoachAttendancePreviewClient />
}
