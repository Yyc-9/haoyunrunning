import SessionPlanPreview from '@/components/SessionPlanPreview'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '學員 GPS 打卡預覽',
  robots: { index: false, follow: false },
}

export default function StudentGpsCheckInPreviewPage() {
  return (
    <div className="min-h-screen bg-apple-gray-50 pb-16">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold leading-6 text-amber-950">學員 GPS 打卡預覽。定位成功後立即解鎖今天的課表，不用等教練確認。定位失敗沒有手動打卡。這個畫面不會寫入簽到。</p>
      <SessionPlanPreview focus="gps" />
    </div>
  )
}
