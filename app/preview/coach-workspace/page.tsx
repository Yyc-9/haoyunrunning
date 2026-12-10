import CoachDashboardClient from '@/app/coach/CoachDashboardClient'
import { sampleDuty, sampleRoster, taipeiToday } from './sample'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '教練工作台預覽',
  robots: { index: false, follow: false },
}

export default function CoachWorkspacePreviewPage() {
  const today = taipeiToday()
  return (
    <div className="pb-24 md:pb-0">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料，沒有讀取或寫入正式名單，也不會改開課時間。</p>
      <CoachDashboardClient preview={{ roster: sampleRoster, coachName: '範例教練', duty: sampleDuty(today), signups: [] }} />
    </div>
  )
}
