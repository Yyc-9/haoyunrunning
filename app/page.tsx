import type { Metadata } from 'next'
import HeroSection from '@/components/HeroSection'
import UpcomingActivitiesSection from '@/components/UpcomingActivitiesSection'
import CoursesSection from '@/components/CoursesSection'

export const metadata: Metadata = {
  title: '好運跑班｜認識跑步，找回屬於自己的步調',
  description: '好運跑班提供科學、系統、個人化的跑步訓練，陪你從規律跑步走向下一個賽事目標。',
  alternates: { canonical: '/' },
}

export default function Home() {
  return (
    <div className="home-page bg-white md:pt-24">
      <HeroSection />
      <UpcomingActivitiesSection />
      <CoursesSection preview />
    </div>
  )
}
