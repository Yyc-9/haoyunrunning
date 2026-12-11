import CoachAttendanceClient from '@/app/coach/attendance/CoachAttendanceClient'
import { sampleAttendance, taipeiToday } from '../sample'

export const metadata = {
  title: '課程點名預覽',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function CoachAttendancePreviewPage({ searchParams }: { searchParams: Promise<{ courseId?: string; sessionDate?: string; filter?: string }> }) {
  const params = await searchParams
  const filter = params.filter === 'present' || params.filter === 'excused' || params.filter === 'deducted' || params.filter === 'unmarked' || params.filter === 'makeup' ? params.filter : undefined
  return (
    <div className="pb-24 md:pb-0">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料，不會寫入點名。一列顯示姓名、狀態與到課、請假、已扣除。到課會標成代打。</p>
      <CoachAttendanceClient previewPayload={sampleAttendance(taipeiToday())} initialCourseId={params.courseId ?? ''} initialSessionDate={params.sessionDate ?? ''} initialFilter={filter} />
    </div>
  )
}
