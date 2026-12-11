import StudentHomePreview from './preview-client'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '學員主界面預覽',
  robots: { index: false, follow: false },
}

export default function StudentHomePreviewPage() {
  return (
    <div className="min-h-screen bg-apple-gray-50 px-4 py-6">
      <p className="mx-auto mb-4 max-w-3xl rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-bold leading-6 text-amber-950">
        介面預覽使用範例資料。打卡、勳章、積分與兌換都只留在這個頁面，不會寫入正式簽到、報名、教練任課或訂單。
      </p>
      <StudentHomePreview />
    </div>
  )
}
