'use client'

import { useSearchParams } from 'next/navigation'
import CoachDutyPanel from '@/app/coach/attendance/CoachDutyPanel'
import {
  PREVIEW_SERVER_TIME,
  PREVIEW_VIEWER_ID,
  previewDutyItems,
} from '@/lib/coach-q4-checkin-preview'

const PREVIEW_ADMIN_ID = 'preview-admin'

export default function CoachCalendarWorkbenchPreviewClient() {
  const searchParams = useSearchParams()
  const adminView = searchParams.get('view') === 'admin'
  const items = previewDutyItems().map((item) => adminView ? { ...item, managedByAdmin: true, canViewRollCall: true } : item)
  const viewerId = adminView ? PREVIEW_ADMIN_ID : PREVIEW_VIEWER_ID

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950">
        這是教練工作台預覽：拿掉「從日曆完成到課」標題區。「其他教練今天的課」在日曆正下方，接著是「我的補簽率」與「待回覆代班」。非本班教練不能打開其他班的點名。畫面依 2026-12-23 示例資料，不需登入，也不會寫入簽到、點名或季度狀態。
        這一版準備接到正式 /coach，合併前正式站仍是舊版。可切換
        <a className="mx-1 underline" href="/preview/coach-calendar-workbench">教練本人</a>
        <a className="mx-1 underline" href="/preview/coach-calendar-workbench?view=admin">管理員查看</a>
      </div>
      <section className="px-3 py-4 sm:px-4 sm:py-6">
        <div className="container mx-auto max-w-6xl">
          <p className="mb-3 text-xs font-black tracking-wide text-apple-blue">
            {adminView ? '管理員查看｜日曆預覽' : '示例教練劉丞恩｜日曆預覽'}
          </p>
          <CoachDutyPanel
            preview={{ items, viewerId, serverTime: PREVIEW_SERVER_TIME }}
            previewRollCallBase="/preview/coach-q4-checkin/roll-call"
            previewWorkbenchLayout
            previewViewerIsAdmin={adminView}
          />
        </div>
      </section>
    </div>
  )
}
