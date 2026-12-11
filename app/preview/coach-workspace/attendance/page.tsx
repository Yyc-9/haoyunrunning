import CoachAttendanceClient from '@/app/coach/attendance/CoachAttendanceClient'
import { sampleAttendance, taipeiToday } from '../sample'

export const metadata = {
  title: '課程點名預覽',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function CoachAttendancePreviewPage({ searchParams }: { searchParams: Promise<{ courseId?: string; sessionDate?: string }> }) {
  const params = await searchParams
  return (
    <div className="pb-24 md:pb-0">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料。草稿季度會被略過，預設停在目前招生季度的今天。</p>
      <CoachAttendanceClient previewPayload={sampleAttendance(taipeiToday())} initialCourseId={params.courseId ?? ''} initialSessionDate={params.sessionDate ?? ''} />
    </div>
  )
}
