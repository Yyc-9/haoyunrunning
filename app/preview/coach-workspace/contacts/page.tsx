import CoachSignupsClient from '@/app/coach/signups/CoachSignupsClient'
import { sampleContacts } from '../sample'

export const metadata = {
  title: '緊急聯絡人預覽',
  robots: { index: false, follow: false },
}

export default function CoachContactsPreviewPage() {
  return (
    <div className="pb-24 md:pb-0">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例電話，沒有讀取正式聯絡人。</p>
      <CoachSignupsClient previewContacts={sampleContacts} />
    </div>
  )
}
