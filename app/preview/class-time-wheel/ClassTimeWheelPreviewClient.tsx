'use client'

import { useState } from 'react'
import { CourseDataEditor } from '@/components/admin/CourseDataEditor'
import { courseTimetableName } from '@/lib/course-name'
import { storedMeetingPoints, type SessionDayUpdate } from '@/lib/course-data-choices'
import { defaultCourseBillingConfig, type CourseBillingConfig } from '@/lib/course-pricing'
import { displayCourseLocation, displayCourseTime } from '@/lib/course-sort'
import { formatPublicPricing, presentCourseOverrides } from '@/lib/public-course-presentation'
import type { CourseOverride } from '@/lib/site-content'

const seasonCode = '2026-Q4'
const previewSlug = 'preview-tuesday-hsinchu-morning'

const seedDraft: CourseOverride = {
  active: true,
  includeSeasonInName: true,
  name: '預覽週二新竹縣晨間班',
  timetableName: '週二新竹縣晨間班',
  weekday: '週二',
  classTime: '05:37（1.5-2 小時）',
  meetingPoint: '竹縣第一運動場',
  location: '新竹縣',
  targetAudience: '想穩定晨跑、循序建立訓練習慣的學員。',
  focus: '晨間有氧、配速穩定與恢復',
  slogan: '從清晨開始，把跑步排進一週',
  campaignLabel: '2026 Q4',
  customCampaignLabel: '',
  trainingItems: ['穩定晨跑節奏', '建立可重複的訓練習慣', '把恢復排進課表'],
  enrollmentNote: '',
  feeNote: '費用與名額請透過 Instagram 諮詢',
  period: '10/6 - 12/22',
  startTime: '05:30',
  timeZone: 'Asia/Taipei',
  coachKeys: ['previewCoach'],
  registrationQuestion: { enabled: false, title: '', options: [], required: true },
}

const seedBilling: CourseBillingConfig = {
  scheduleReady: true,
  sessionDates: ['2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24', '2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'],
  returningFullPrice: 4950,
  newFullPrice: 5500,
  returningLateRate: 450,
  referredLateRate: 450,
  standardLateRate: 500,
  regularUntilSessionNumber: 1,
  regularCutoffConfigured: true,
  priceLockHours: 24,
}

const coaches = [
  { coachKey: 'previewCoach', displayName: '預覽教練', published: true },
]

export default function ClassTimeWheelPreviewClient() {
  const [draft, setDraft] = useState<CourseOverride>(seedDraft)
  const [capacity, setCapacity] = useState(40)
  const [billing, setBilling] = useState<CourseBillingConfig>(seedBilling)
  const [message, setMessage] = useState('')

  function applySessionMark(next: SessionDayUpdate) {
    setDraft((current) => ({ ...current, period: next.period }))
    setBilling((current) => ({ ...current, sessionDates: next.sessionDates }))
  }

  function rebuildDates() {
    const generated = defaultCourseBillingConfig({ period: String(draft.period ?? ''), weekday: String(draft.weekday ?? '') }, seasonCode)
    setBilling((current) => ({
      ...current,
      scheduleReady: generated.sessionDates.length > 0,
      sessionDates: generated.sessionDates,
      returningFullPrice: generated.sessionDates.length * current.returningLateRate,
      newFullPrice: generated.sessionDates.length * current.standardLateRate,
    }))
    setMessage('已在這個畫面依課程週期重排日期，沒有寫入資料庫。')
  }

  const presented = presentCourseOverrides({
    [previewSlug]: draft,
  }, {
    [previewSlug]: billing,
  }, { [previewSlug]: capacity }, {}, new Date('2026-12-17T12:00:00+08:00'))[previewSlug]
  const cardTitle = courseTimetableName(String(presented.name ?? ''), presented.timetableName)
  const clock = displayCourseTime(String(presented.classTime ?? ''))
  const place = displayCourseLocation(String(presented.location ?? ''))
  const pricing = presented.publicPricing ? formatPublicPricing(presented.publicPricing) : '尚未啟用自動計價'

  return (
    <main data-write="none" className="admin-shell overflow-x-hidden bg-[#f3f1ec] px-4 pb-24 pt-24 md:px-6">
      <div className="mx-auto max-w-5xl min-w-0">
        <p className="rounded-2xl bg-amber-100 px-4 py-3 text-sm font-black leading-6 text-amber-950">預覽 · 不寫入資料庫 · 正式站不會變更</p>
        <h1 className="mt-4 text-3xl font-black leading-tight text-apple-gray-900 md:text-4xl">季度設定 · 上課時間滑動選擇</h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-apple-gray-600">
          這個畫面只改目前正在編輯的這一班上課時鐘。原本的固定時段是已存過的上課時間字串，用來改這一班的時間，不是用來改選另一堂課。選班仍在季度管理的課程列表。
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-apple-gray-600">
          這個預覽使用與正式季度管理相同的滾輪，但只改這個畫面。時間顯示成開始到結束，例如 05:37-07:37。現有班級多半存成 05:37（1.5-2 小時）這種開始時間加時長；打開時不改寫原資料，結束時間先按已存時長的上限推算，1.5-2 小時就用 2 小時。管理員滑動後，這個畫面的草稿會改成 00:00-00:00。仍要按儲存才會寫入；這個預覽的儲存不會寫入資料庫。
        </p>

        <div className="mt-6 min-w-0 rounded-[28px] border border-black/10 bg-white md:overflow-hidden md:rounded-lg">
          <div className="border-b border-black/10 px-4 py-5 md:px-6">
            <p className="text-xs font-black tracking-wide text-apple-gray-500">預覽示範班</p>
            <h2 className="mt-1 text-2xl font-black">週二新竹縣晨間班</h2>
            <p className="mt-2 text-sm leading-6 text-apple-gray-500">不會儲存、不會發布，也不會改到已上線的開課時間、學員或角標。</p>
          </div>
          <div className="min-w-0 p-4 md:p-5">
            <CourseDataEditor
              english={false}
              seasonCode={seasonCode}
              draft={draft}
              setDraft={setDraft}
              capacity={capacity}
              setCapacity={setCapacity}
              billing={billing}
              setBilling={setBilling}
              classTimes={[]}
              meetingPoints={storedMeetingPoints}
              coaches={coaches}
              previewSlug={previewSlug}
              classTimePicker="wheel"
              onToggleCoach={(coachKey, selected) => setDraft((current) => {
                const keys = current.coachKeys ?? []
                return { ...current, coachKeys: selected ? (keys.includes(coachKey) ? keys : [...keys, coachKey]) : keys.filter((key) => key !== coachKey) }
              })}
              onMoveCoach={(coachKey, direction) => setDraft((current) => {
                const keys = [...(current.coachKeys ?? [])]
                const index = keys.indexOf(coachKey)
                const target = index + direction
                if (index < 0 || target < 0 || target >= keys.length) return current
                const next = [...keys]
                const [moved] = next.splice(index, 1)
                next.splice(target, 0, moved)
                return { ...current, coachKeys: next }
              })}
              onRebuildDates={rebuildDates}
              onSessionMark={applySessionMark}
              onRestore={() => { setDraft(seedDraft); setCapacity(40); setBilling(seedBilling); setMessage('已還原這個畫面上的示範資料。') }}
              onSave={() => setMessage('這是預覽，沒有寫入資料庫，也沒有發布。')}
              saveLabel="儲存並發布至課程與日程表"
              message={message}
            />
          </div>
        </div>

        <section id="public-course-mirror" className="mt-8 space-y-4">
          <h2 className="text-2xl font-black text-apple-gray-900">前台對照</h2>
          <p className="max-w-3xl text-sm leading-6 text-apple-gray-600">上課時鐘仍是課表上的 {clock}，沒有改成簽到時間。這裡只反映這個預覽畫面。</p>
          <article className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-black text-apple-gray-500">課表卡片</p>
            <h3 className="mt-2 text-base font-black">{cardTitle}</h3>
            <p className="mt-2 text-xs font-black text-apple-gray-700" data-preview-public-clock="">{clock}</p>
            <p className="mt-2 text-xs font-bold text-apple-gray-600">{place} · {presented.meetingPoint}</p>
            <p className="mt-2 text-xs font-bold">{presented.publicPricing ? `剩餘 ${presented.publicPricing.sessionCount} 堂 · 新學員估算 ${presented.publicPricing.amountText}` : '沒有自動費用'}</p>
          </article>
          <article className="rounded-[1.5rem] bg-[#111] p-5 text-white">
            <h3 className="text-lg font-bold">上課地點</h3>
            <p className="mt-3 text-3xl font-black">{place}</p>
            <p className="mt-3 text-base">{presented.meetingPoint}</p>
            <dl className="mt-6 grid grid-cols-3 gap-4 text-sm">
              <div><dt className="text-white/70">上課星期</dt><dd className="mt-1 font-bold">{presented.weekday}</dd></div>
              <div><dt className="text-white/70">上課時間</dt><dd className="mt-1 font-bold">{clock}</dd></div>
              <div><dt className="text-white/70">課程週期</dt><dd className="mt-1 font-bold">{presented.period}</dd></div>
            </dl>
            <p className="mt-4 text-sm leading-6">{pricing}</p>
          </article>
        </section>
      </div>
    </main>
  )
}
