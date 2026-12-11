import AdminCoachDuty, { type DutyItem } from '@/components/admin/AdminCoachDuty'
import { taipeiToday } from '@/app/preview/coach-workspace/sample'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '教練出勤統計預覽',
  robots: { index: false, follow: false },
}

function dutyItem(partial: Pick<DutyItem, 'id' | 'courseSeasonCourseId' | 'courseName' | 'scheduledCoachId' | 'scheduledCoachName' | 'actualCoachId' | 'actualCoachName' | 'coachRole' | 'leaveStatus' | 'attendanceState' | 'isCancelled'> & { sessionDate: string } & Partial<Pick<DutyItem, 'substituteCoachId' | 'substituteCoachName' | 'substituteResponse' | 'leaveReason'>>): DutyItem {
  const handedOff = Boolean(partial.actualCoachId && partial.actualCoachId !== partial.scheduledCoachId)
  return {
    seasonId: 'q4',
    seasonName: '2026 第四季',
    startTime: '19:00',
    leaveReason: '',
    recommendedSubstituteName: '',
    substituteCoachId: handedOff ? partial.actualCoachId : '',
    substituteCoachName: handedOff ? partial.actualCoachName : '',
    substituteResponse: handedOff ? 'accepted' : 'none',
    adminStatus: 'not_required',
    adminReason: '',
    checkedInAt: partial.attendanceState === 'on_time' || partial.attendanceState === 'late' ? `${partial.sessionDate}T11:00:00.000Z` : '',
    manualCorrection: false,
    salaryStatusLabel: '待設定課酬',
    ...partial,
  }
}

export default async function AdminCoachDutyPreviewPage({ searchParams }: { searchParams: Promise<{ coach?: string }> }) {
  const params = await searchParams
  const coach = params.coach === 'all' || params.coach === 'coach-b' || params.coach === 'coach-c' ? params.coach : 'coach-a'
  const today = taipeiToday()
  const items: DutyItem[] = [
    dutyItem({ id: 'a1', courseSeasonCourseId: 'class-a', courseName: '新竹早鳥班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-a', actualCoachName: '範例教練甲', coachRole: 'head_coach', leaveStatus: 'none', attendanceState: 'on_time', isCancelled: false }),
    dutyItem({ id: 'a2', courseSeasonCourseId: 'class-a', courseName: '新竹早鳥班', sessionDate: today, scheduledCoachId: 'coach-b', scheduledCoachName: '範例教練乙', actualCoachId: 'coach-b', actualCoachName: '範例教練乙', coachRole: 'coach', leaveStatus: 'none', attendanceState: 'on_time', isCancelled: false }),
    dutyItem({ id: 'b1', courseSeasonCourseId: 'class-b', courseName: '台北夜跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-a', actualCoachName: '範例教練甲', coachRole: 'head_coach', leaveStatus: 'none', attendanceState: 'late', isCancelled: false }),
    dutyItem({ id: 'c1', courseSeasonCourseId: 'class-c', courseName: '竹北夜跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-a', actualCoachName: '範例教練甲', coachRole: 'coach', leaveStatus: 'none', attendanceState: 'not_checked_in', isCancelled: false }),
    dutyItem({ id: 'd1', courseSeasonCourseId: 'class-d', courseName: '竹南晨跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-c', actualCoachName: '範例代班', coachRole: 'substitute', leaveStatus: 'approved', attendanceState: 'substitute_absent', isCancelled: false }),
    dutyItem({ id: 'e1', courseSeasonCourseId: 'class-e', courseName: '板橋夜跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: '', actualCoachName: '', coachRole: 'coach', leaveStatus: 'approved', attendanceState: 'leave_approved', isCancelled: false }),
    dutyItem({ id: 'f1', courseSeasonCourseId: 'class-f', courseName: '桃園晨跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-c', actualCoachName: '範例代班', coachRole: 'substitute', leaveStatus: 'approved', attendanceState: 'on_time', isCancelled: false }),
    dutyItem({ id: 'g1', courseSeasonCourseId: 'class-g', courseName: '停課範例班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-a', actualCoachName: '範例教練甲', coachRole: 'coach', leaveStatus: 'none', attendanceState: 'cancelled', isCancelled: true }),
    dutyItem({ id: 'h1', courseSeasonCourseId: 'class-h', courseName: '中壢晨跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-a', actualCoachName: '範例教練甲', coachRole: 'coach', leaveStatus: 'approved', attendanceState: 'not_checked_in', isCancelled: false, substituteCoachId: 'coach-c', substituteCoachName: '範例代班', substituteResponse: 'rejected', leaveReason: '代班教練無法到場' }),
    dutyItem({ id: 'i1', courseSeasonCourseId: 'class-i', courseName: '台中夜跑班', sessionDate: today, scheduledCoachId: 'coach-a', scheduledCoachName: '範例教練甲', actualCoachId: 'coach-c', actualCoachName: '範例代班', coachRole: 'substitute', leaveStatus: 'none', attendanceState: 'on_time', isCancelled: false }),
  ]

  return (
    <div className="min-h-screen bg-apple-gray-50 pb-16">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料，沒有讀取或寫入正式出勤。預設選中範例教練甲，可改選其他教練或全部教練。</p>
      <div className="mx-auto max-w-6xl px-3 py-4">
        <AdminCoachDuty previewItems={items} initialCoachFilter={coach} />
      </div>
    </div>
  )
}
