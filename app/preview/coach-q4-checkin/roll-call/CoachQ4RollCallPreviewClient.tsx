'use client'

import { useSearchParams } from 'next/navigation'
import CoachAttendanceClient from '@/app/coach/attendance/CoachAttendanceClient'
import { PREVIEW_TODAY, PREVIEW_VIEWER_ID, previewAttendancePayload, previewCoachOwnsCourse, previewCourses } from '@/lib/coach-q4-checkin-preview'

export default function CoachQ4RollCallPreviewClient() {
  const searchParams = useSearchParams()
  const adminView = searchParams.get('view') === 'admin'
  const courseId = searchParams.get('courseId') || 'preview-q4-hsinchu-morning'
  const sessionDate = searchParams.get('sessionDate') || PREVIEW_TODAY
  const course = previewCourses.find((item) => item.courseSeasonCourseId === courseId)
  const allowed = adminView || previewCoachOwnsCourse(courseId, PREVIEW_VIEWER_ID)

  if (!allowed) {
    return (
      <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
        <p className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          這是介面預覽，不會寫入點名。
        </p>
        <section className="mx-auto max-w-3xl px-4 py-8">
          <h1 className="text-2xl font-black text-black">非本班教練不能查看這班點名</h1>
          <p className="mt-3 text-sm font-semibold leading-6 text-apple-gray-600">
            {course?.courseName || courseId} 沒有指派給示例教練劉丞恩。管理員仍可查看每一班。
          </p>
        </section>
      </div>
    )
  }

  const payload = previewAttendancePayload(courseId, sessionDate, { viewerId: PREVIEW_VIEWER_ID, isAdmin: adminView })

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
      <p className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        這是介面預覽，不會寫入點名。目前打開的是同一堂課的學生簽到：{course?.seasonName || '課程'}｜{course?.courseName || courseId}｜{sessionDate}。
        {adminView ? '管理員可以查看每一班。' : '這裡只列出指派給示例教練的班。'}
      </p>
      <CoachAttendanceClient previewPayload={payload} initialCourseId={courseId} initialSessionDate={sessionDate} />
    </div>
  )
}
