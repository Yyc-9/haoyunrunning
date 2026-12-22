'use client'

import AdminCoachDuty, { type DutyItem } from '@/components/admin/AdminCoachDuty'

function taipeiToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

const previewCoach = { id: 'preview-coach', name: '預覽教練', email: '' }

function previewItems(): DutyItem[] {
  const sessionDate = taipeiToday()
  return [{
    id: 'preview-duty-1',
    seasonId: 'preview-season',
    seasonName: '預覽季度',
    courseName: '預覽初階班',
    courseSeasonCourseId: 'preview-course',
    sessionDate,
    startTime: '19:00',
    scheduledCoachId: previewCoach.id,
    scheduledCoachName: previewCoach.name,
    actualCoachId: previewCoach.id,
    actualCoachName: previewCoach.name,
    coachRole: 'coach',
    leaveStatus: 'none',
    leaveReason: '',
    recommendedSubstituteName: '',
    substituteCoachId: '',
    substituteCoachName: '',
    substituteResponse: 'none',
    adminStatus: 'not_required',
    adminReason: '',
    attendanceState: 'on_time',
    checkedInAt: `${sessionDate}T19:02:00+08:00`,
    manualCorrection: false,
    isCancelled: false,
  }]
}

export default function CoachAttendancePreviewClient() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl bg-white px-4 py-24 text-black">
      <p className="text-xs font-black uppercase tracking-wide text-apple-blue">預覽</p>
      <h1 className="mt-2 text-2xl font-black">管理員出勤與代班</h1>
      <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-apple-gray-600">
        這頁只用假資料展示管理員教練出勤畫面，不會讀寫正式簽到或點名。請展開課次，並打開「人工修正出勤」，核對列表與視窗內容。
      </p>
      <div className="mt-6 overflow-hidden rounded-2xl border border-black/10">
        <AdminCoachDuty previewItems={previewItems()} previewCoaches={[previewCoach]} initialCoachId="all" />
      </div>
    </main>
  )
}
