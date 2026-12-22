'use client'

import { useSearchParams } from 'next/navigation'
import CoachAttendanceClient, { type AttendancePayload } from '@/app/coach/attendance/CoachAttendanceClient'

export default function CoachCheckinRollCallPreviewClient() {
  const searchParams = useSearchParams()
  const courseId = searchParams.get('courseId') || 'preview-course'
  const sessionDate = searchParams.get('sessionDate') || '2026-12-22'
  const startTime = searchParams.get('startTime') || '19:00'
  const payload: AttendancePayload = {
    includesEveryOperatingClass: false,
    courses: [{
      seasonId: 'preview-season',
      seasonName: '預覽季度',
      seasonStatus: 'active',
      isCurrentSeason: true,
      courseSeasonCourseId: courseId,
      courseSlug: 'preview-class',
      courseName: '預覽初階班',
      weekday: '週二',
      location: '預覽田徑場',
      meetingPoint: '預覽田徑場門口',
      startTime,
      classTime: `${startTime}（預覽）`,
      sessionDates: [sessionDate],
    }],
    focus: { courseId, sessionDate, seasonId: 'preview-season' },
    enrollments: [{
      id: 'preview-student',
      season_id: 'preview-season',
      course_season_course_id: courseId,
      course_slug: 'preview-class',
      home_course_name: '預覽初階班',
      name: '預覽學員',
      email: '',
      status: 'approved',
      billing_start_session_date: sessionDate,
      prior_attendance_claimed: false,
      attendance_verification_status: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
    }],
    attendance: [],
    checkins: [],
    makeups: [],
    cancellations: [],
  }

  return (
    <div className="min-h-screen bg-apple-gray-50">
      <p className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        這是介面預覽，不會寫入點名。目前打開的是同一堂課的學生簽到：預覽初階班 {sessionDate}。
      </p>
      <CoachAttendanceClient previewPayload={payload} initialCourseId={courseId} initialSessionDate={sessionDate} />
    </div>
  )
}
