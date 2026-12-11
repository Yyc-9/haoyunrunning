import StudentAttendancePanel from '@/components/StudentAttendancePanel'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '學員 GPS 打卡預覽',
  robots: { index: false, follow: false },
}

function taipeiClock() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date())
}

function taipeiToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export default function StudentGpsPreviewPage() {
  const today = taipeiToday()
  const startTime = taipeiClock()
  return (
    <div className="min-h-screen bg-apple-gray-50 px-4 py-6">
      <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料。GPS 成功只會在這個頁面顯示解鎖，不會寫入正式簽到。</p>
      <StudentAttendancePanel previewPayload={{
        season: { id: 'q4', name: '2026 第四季', code: '2026-Q4', endsOn: '2026-12-31' },
        seasons: [{ id: 'q4', name: '2026 第四季' }],
        courses: [{
          seasonId: 'q4',
          seasonName: '2026 第四季',
          courseSeasonCourseId: 'early',
          courseSlug: 'hsinchu',
          courseName: '2026Q4週三新竹早鳥班',
          weekday: '週三',
          classTime: startTime,
          startTime,
          location: '新竹市',
          sessionDates: [today],
          capacity: 20,
          approvedCount: 2,
          registeredCount: 2,
          scheduledMakeupCounts: {},
        }],
        enrollments: [{
          id: 'sample-1',
          seasonId: 'q4',
          courseSeasonCourseId: 'early',
          courseSlug: 'hsinchu',
          courseName: '2026Q4週三新竹早鳥班',
          name: '範例學員甲',
          email: 'sample-a@example.invalid',
        }],
        attendance: [],
        checkins: [],
        makeups: [],
        cancellations: [],
      }} />
    </div>
  )
}
