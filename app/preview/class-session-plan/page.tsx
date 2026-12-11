import SessionPlanPreview from '@/components/SessionPlanPreview'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '訓練計劃預覽',
  robots: { index: false, follow: false },
}

export default function ClassSessionPlanPreviewPage() {
  return (
    <div className="min-h-screen bg-apple-gray-50 pb-16">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold leading-6 text-amber-950">訓練計劃預覽使用範例課次。教練可提前發布；學員在開課前 1 小時才看得到。到了那個時間仍未發布，會出現教練通知。這個畫面不會寫入資料庫。</p>
      <SessionPlanPreview focus="plan" />
    </div>
  )
}
