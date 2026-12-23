'use client'

import CoachDutyPanel from '@/app/coach/attendance/CoachDutyPanel'
import {
  PREVIEW_SERVER_TIME,
  PREVIEW_VIEWER_ID,
  previewDutyItems,
} from '@/lib/coach-q4-checkin-preview'

export default function CoachCalendarWorkbenchPreviewClient() {
  const items = previewDutyItems()

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950">
        這是教練工作台預覽：只保留日曆，拿掉與日曆重複的課程列表。畫面依 2026-12-23 示例資料，不需登入，也不會寫入簽到、點名或季度狀態。
        點有課的日期可完成本人簽到或隔天補簽；簽到後會進入同一堂的學生點名預覽。
        已上完的週六臺北早鳥班與已封存的第三季不應出現。正式 /coach 頁面維持原本列表與日曆。
      </div>
      <section className="px-3 py-4 sm:px-4 sm:py-6">
        <div className="container mx-auto max-w-6xl">
          <p className="mb-3 text-xs font-black tracking-wide text-apple-blue">教練本人到課工作台｜示例教練劉丞恩｜日曆預覽</p>
          <CoachDutyPanel
            preview={{ items, viewerId: PREVIEW_VIEWER_ID, serverTime: PREVIEW_SERVER_TIME }}
            previewRollCallBase="/preview/coach-q4-checkin/roll-call"
            calendarOnly
          />
        </div>
      </section>
    </div>
  )
}
