import type { Metadata } from 'next'
import CoachCalendarWorkbenchPreviewClient from './CoachCalendarWorkbenchPreviewClient'

export const metadata: Metadata = {
  title: '教練日曆工作台預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function CoachCalendarWorkbenchPreviewPage() {
  return <CoachCalendarWorkbenchPreviewClient />
}
