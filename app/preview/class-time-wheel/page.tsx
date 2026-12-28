import type { Metadata } from 'next'
import ClassTimeWheelPreviewClient from './ClassTimeWheelPreviewClient'

export const metadata: Metadata = {
  title: '上課時間滑動選擇預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function ClassTimeWheelPreviewPage() {
  return <ClassTimeWheelPreviewClient />
}
