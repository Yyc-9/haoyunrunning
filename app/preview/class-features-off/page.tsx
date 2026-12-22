import type { Metadata } from 'next'
import ClassFeaturesOffPreviewClient from './ClassFeaturesOffPreviewClient'

export const metadata: Metadata = {
  title: '課堂課表與學生打卡預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function ClassFeaturesOffPreviewPage() {
  return <ClassFeaturesOffPreviewClient />
}
