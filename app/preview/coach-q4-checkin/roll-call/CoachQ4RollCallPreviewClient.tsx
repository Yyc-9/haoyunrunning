'use client'

import { useSearchParams } from 'next/navigation'
import CoachAttendanceClient from '@/app/coach/attendance/CoachAttendanceClient'
import { PREVIEW_TODAY, previewAttendancePayload, previewCourses } from '@/lib/coach-q4-checkin-preview'

export default function CoachQ4RollCallPreviewClient() {
  const searchParams = useSearchParams()
  const courseId = searchParams.get('courseId') || 'preview-q4-hsinchu-morning'
  const sessionDate = searchParams.get('sessionDate') || PREVIEW_TODAY
  const course = previewCourses.find((item) => item.courseSeasonCourseId === courseId)
  const payload = previewAttendancePayload(courseId, sessionDate)

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
      <p className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        這是介面預覽，不會寫入點名。目前打開的是同一堂課的學生簽到：{course?.seasonName || '課程'}｜{course?.courseName || courseId}｜{sessionDate}。
      </p>
      <CoachAttendanceClient previewPayload={payload} initialCourseId={courseId} initialSessionDate={sessionDate} />
    </div>
  )
}
