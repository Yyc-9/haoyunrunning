import StudentAttendancePanel from '@/components/StudentAttendancePanel'
import type { StudentAttendanceCourse, StudentAttendanceEnrollment } from '@/lib/course-attendance'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '學員點名表預覽',
  robots: { index: false, follow: false },
}

const thursdayDates = [
  '2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22', '2026-10-29',
  '2026-11-05', '2026-11-12', '2026-11-19', '2026-11-26',
  '2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31',
]

function sampleCourse(sessionDates: string[]): StudentAttendanceCourse {
  return {
    seasonId: 'q4',
    seasonName: '2026 第四季',
    courseSeasonCourseId: 'thursday',
    courseSlug: 'xinzhuang-thursday',
    courseName: '2026Q4週四新莊初階班',
    weekday: '週四',
    classTime: '19:27（1.5-2 小時）',
    startTime: '19:27',
    location: '新莊',
    sessionDates,
    capacity: 20,
    approvedCount: 1,
    registeredCount: 1,
    scheduledMakeupCounts: {},
  }
}

function sampleEnrollment(): StudentAttendanceEnrollment {
  return {
    id: 'sample-1',
    seasonId: 'q4',
    courseSeasonCourseId: 'thursday',
    courseSlug: 'xinzhuang-thursday',
    courseName: '2026Q4週四新莊初階班',
    name: '範例學員',
    email: 'sample@example.invalid',
  }
}

export default async function StudentAttendancePreviewPage({ searchParams }: { searchParams: Promise<{ ended?: string }> }) {
  const params = await searchParams
  const ended = params.ended === '1'
  const course = sampleCourse(ended ? ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22'] : thursdayDates)
  return (
    <div className="min-h-screen bg-apple-gray-50 px-4 py-6">
      <p className="mx-auto mb-4 max-w-3xl rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料，不會寫入點名或簽到。</p>
      <div className="mx-auto max-w-3xl">
        <StudentAttendancePanel previewPayload={{
          season: { id: 'q4', name: '2026 第四季', code: '2026-Q4', endsOn: ended ? '2026-10-31' : '2026-12-31' },
          seasons: [{ id: 'q4', name: '2026 第四季' }],
          courses: [course],
          enrollments: [sampleEnrollment()],
          attendance: [],
          checkins: [],
          makeups: [],
          cancellations: [],
        }} />
      </div>
    </div>
  )
}
