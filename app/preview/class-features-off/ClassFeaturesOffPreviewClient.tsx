'use client'

import CoachDutyPanel from '@/app/coach/attendance/CoachDutyPanel'
import StudentAttendancePanel from '@/components/StudentAttendancePanel'
import StudentClassHome from '@/components/StudentClassHome'

const today = '2026-12-22'

function openPreviewStartTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const minutes = Number(values.hour) * 60 + Number(values.minute)
  const startMinutes = Math.min(23 * 60 + 30, Math.max(minutes + 20, 45))
  return `${String(Math.floor(startMinutes / 60)).padStart(2, '0')}:${String(startMinutes % 60).padStart(2, '0')}`
}

export default function ClassFeaturesOffPreviewClient() {
  const startTime = openPreviewStartTime()
  return (
    <div className="min-h-screen bg-apple-gray-50 px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
          這是預覽，使用假資料。課堂課表上傳與打卡後看今天課表仍取消。學生 GPS 打卡改為每次 1 積分。教練自己簽到與幫學生點名仍保留。
        </p>
        <section>
          <h1 className="mb-3 text-xl font-black">學員主畫面</h1>
          <StudentClassHome preview={{
            now: `${today}T10:00:00+08:00`,
            unlocked: false,
            plan: { title: '預覽課表', body: '這份課表不應出現在預覽。', sessionDate: today, startTime: '19:00' },
            attendance: {
              season: { id: 'preview-season', name: '預覽季度', code: 'preview', endsOn: '2026-12-31' },
              courses: [{
                seasonId: 'preview-season',
                seasonName: '預覽季度',
                courseSeasonCourseId: 'preview-course',
                courseSlug: 'preview-class',
                courseName: '預覽初階班',
                weekday: '週二',
                classTime: '19:00',
                startTime,
                location: '預覽田徑場',
                sessionDates: [today],
                capacity: 20,
                approvedCount: 1,
                scheduledMakeupCounts: {},
              }],
              enrollments: [{
                id: 'preview-enrollment',
                seasonId: 'preview-season',
                courseSeasonCourseId: 'preview-course',
                courseSlug: 'preview-class',
                courseName: '預覽初階班',
                name: '預覽學員',
                email: '',
              }],
              attendance: [],
              cancellations: [],
              checkins: [],
            },
          }} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-black">學員點名表</h2>
          <StudentAttendancePanel previewPayload={{
            season: { id: 'preview-season', name: '預覽季度', code: 'preview', endsOn: '2026-12-31' },
            courses: [{
              seasonId: 'preview-season',
              seasonName: '預覽季度',
              courseSeasonCourseId: 'preview-course',
              courseSlug: 'preview-class',
              courseName: '預覽初階班',
              weekday: '週二',
              classTime: '19:00',
              startTime: '19:00',
              location: '預覽田徑場',
              sessionDates: [today],
              capacity: 20,
              approvedCount: 1,
              scheduledMakeupCounts: {},
            }],
            enrollments: [{
              id: 'preview-enrollment',
              seasonId: 'preview-season',
              courseSeasonCourseId: 'preview-course',
              courseSlug: 'preview-class',
              courseName: '預覽初階班',
              name: '預覽學員',
              email: '',
            }],
            attendance: [],
            makeups: [],
            cancellations: [],
            checkins: [],
          }} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-black">教練本人簽到</h2>
          <CoachDutyPanel preview={{
            viewerId: 'preview-coach',
            serverTime: new Date().toISOString(),
            items: [
              {
                id: 'preview-duty',
                courseSeasonCourseId: 'preview-course',
                courseName: '預覽初階班',
                location: '預覽田徑場',
                sessionDate: today,
                startTime,
                scheduledCoachId: 'preview-coach',
                scheduledCoachName: '預覽教練',
                actualCoachId: 'preview-coach',
                actualCoachName: '預覽教練',
                coachRole: 'coach',
                leaveStatus: 'none',
                leaveReason: '',
                substituteCoachId: '',
                substituteCoachName: '',
                substituteResponse: 'none',
                adminStatus: 'not_required',
                attendanceState: 'check_in_open',
                checkedInAt: '',
                punctuality: '',
                canViewCheckIn: true,
                canCheckIn: true,
                checkInOpensAt: `${today}T18:15:00+08:00`,
                canRequestLeave: true,
                canRespondSubstitute: false,
                managedByAdmin: false,
                isCancelled: false,
              },
              {
                id: 'preview-duty-ontime',
                courseSeasonCourseId: 'preview-course',
                courseName: '預覽初階班',
                location: '預覽田徑場',
                sessionDate: '2026-12-15',
                startTime,
                scheduledCoachId: 'preview-coach',
                scheduledCoachName: '預覽教練',
                actualCoachId: 'preview-coach',
                actualCoachName: '預覽教練',
                coachRole: 'coach',
                leaveStatus: 'none',
                leaveReason: '',
                substituteCoachId: '',
                substituteCoachName: '',
                substituteResponse: 'none',
                adminStatus: 'not_required',
                attendanceState: 'on_time',
                checkedInAt: '2026-12-15T10:50:00.000Z',
                punctuality: 'on_time',
                canViewCheckIn: true,
                canCheckIn: false,
                checkInOpensAt: '2026-12-15T10:15:00.000Z',
                canRequestLeave: false,
                canRespondSubstitute: false,
                managedByAdmin: false,
                isCancelled: false,
              },
              {
                id: 'preview-duty-after-start',
                courseSeasonCourseId: 'preview-course',
                courseName: '預覽初階班',
                location: '預覽田徑場',
                sessionDate: '2026-12-16',
                startTime,
                scheduledCoachId: 'preview-coach',
                scheduledCoachName: '預覽教練',
                actualCoachId: 'preview-coach',
                actualCoachName: '預覽教練',
                coachRole: 'coach',
                leaveStatus: 'none',
                leaveReason: '',
                substituteCoachId: '',
                substituteCoachName: '',
                substituteResponse: 'none',
                adminStatus: 'not_required',
                attendanceState: 'on_time',
                checkedInAt: '2026-12-16T12:10:00.000Z',
                punctuality: 'on_time',
                canViewCheckIn: true,
                canCheckIn: false,
                checkInOpensAt: '2026-12-16T10:15:00.000Z',
                canRequestLeave: false,
                canRespondSubstitute: false,
                managedByAdmin: false,
                isCancelled: false,
              },
              {
                id: 'preview-duty-makeup',
                courseSeasonCourseId: 'preview-course',
                courseName: '預覽初階班',
                location: '預覽田徑場',
                sessionDate: '2026-12-17',
                startTime,
                scheduledCoachId: 'preview-coach',
                scheduledCoachName: '預覽教練',
                actualCoachId: 'preview-coach',
                actualCoachName: '預覽教練',
                coachRole: 'coach',
                leaveStatus: 'none',
                leaveReason: '',
                substituteCoachId: '',
                substituteCoachName: '',
                substituteResponse: 'none',
                adminStatus: 'not_required',
                attendanceState: 'makeup',
                checkedInAt: '2026-12-18T02:10:00.000Z',
                punctuality: 'on_time',
                canViewCheckIn: true,
                canCheckIn: false,
                checkInOpensAt: '2026-12-17T10:15:00.000Z',
                canRequestLeave: false,
                canRespondSubstitute: false,
                managedByAdmin: false,
                isCancelled: false,
              },
            ],
          }} />
        </section>
      </div>
    </div>
  )
}
