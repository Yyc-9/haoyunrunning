import CoachStudentsClient from '@/app/coach/students/CoachStudentsClient'
import { sampleRoster } from '../sample'

export const metadata = {
  title: '學員列表預覽',
  robots: { index: false, follow: false },
}

export default function CoachStudentsPreviewPage() {
  return (
    <div className="pb-24 md:pb-0">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料，沒有讀取正式學員名單。</p>
      <CoachStudentsClient previewRoster={sampleRoster} />
    </div>
  )
}
