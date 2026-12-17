import type { Metadata } from 'next'
import CoursesSection from '@/components/CoursesSection'

export const metadata: Metadata = {
  title: '訓練課程 - 好運跑班',
  description: '查看好運跑班本季度課表、上課地點、訓練方向與課程報名資訊。',
  alternates: { canonical: '/courses' },
}

export default function CoursesPage() {
  return (
    <div className="kinetic-page pt-[calc(60px+env(safe-area-inset-top,0px))] md:pt-24 min-h-screen bg-gradient-to-b from-gray-50 to-white">
      <CoursesSection />
    </div>
  )
}
