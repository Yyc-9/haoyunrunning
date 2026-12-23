'use client'

import CoachDutyPanel from '@/app/coach/attendance/CoachDutyPanel'
import CoachAttendanceClient from '@/app/coach/attendance/CoachAttendanceClient'
import {
  PREVIEW_SERVER_TIME,
  PREVIEW_TODAY,
  PREVIEW_VIEWER_ID,
  previewAttendancePayload,
  previewDutyItems,
} from '@/lib/coach-q4-checkin-preview'

export default function CoachQ4CheckinPreviewClient() {
  const items = previewDutyItems()
  const attendance = previewAttendancePayload('preview-q4-hsinchu-morning', PREVIEW_TODAY)

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950">
        這是第四季剩餘課程簽到預覽。畫面依 2026-12-23 正式課表整理成示例資料，不需登入，也不會寫入簽到、點名或季度狀態。
        今天第一季尚未開課，所以「今日課程」是第四季剩餘課；日曆切到 2027 年 1 月可看到第一季。
        已上完的週六臺北早鳥班與已封存的第三季不應出現。
      </div>
      <section className="px-4 py-6">
        <div className="container mx-auto max-w-6xl">
          <p className="mb-3 text-xs font-black tracking-wide text-apple-blue">教練本人到課工作台｜示例教練劉丞恩</p>
          <CoachDutyPanel
            preview={{ items, viewerId: PREVIEW_VIEWER_ID, serverTime: PREVIEW_SERVER_TIME }}
            previewRollCallBase="/preview/coach-q4-checkin/roll-call"
          />
        </div>
      </section>
      <section className="px-4 pb-10">
        <div className="container mx-auto max-w-6xl">
          <p className="mb-3 text-xs font-black tracking-wide text-apple-blue">學生點名頁｜第四季標示</p>
          <CoachAttendanceClient
            previewPayload={attendance}
            initialCourseId="preview-q4-hsinchu-morning"
            initialSessionDate={PREVIEW_TODAY}
          />
        </div>
      </section>
    </div>
  )
}
