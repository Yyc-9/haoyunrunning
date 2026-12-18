'use client'

import { useState } from 'react'
import { CourseDataEditor } from '@/components/admin/CourseDataEditor'
import { courseTimetableName } from '@/lib/course-name'
import { storedClassTimes, storedMeetingPoints, type SessionDayUpdate } from '@/lib/course-data-choices'
import { defaultCourseBillingConfig, type CourseBillingConfig } from '@/lib/course-pricing'
import { displayCourseLocation, displayCourseTime } from '@/lib/course-sort'
import { formatPublicPricing, presentCourseOverrides } from '@/lib/public-course-presentation'
import type { CourseOverride } from '@/lib/site-content'

const seasonCode = '2027-Q1'
const previewSlug = 'hsinchu-beginner-tuesday'

const seedDraft: CourseOverride = {
  active: true,
  includeSeasonInName: true,
  name: '2027Q1週四新莊初階班',
  timetableName: '',
  weekday: '週四',
  classTime: '19:27（1.5-2 小時）',
  meetingPoint: '新莊體育場',
  location: '新北市',
  targetAudience: '想建立跑步習慣、循序漸進避免受傷，並已能完成 5-10KM 的跑步新手。',
  focus: '零基礎走跑入門、呼吸節奏與運動習慣建立',
  slogan: '與你一同跨出起點，扎實累積，跑向本季的目標',
  campaignLabel: 'S1 | 2027 RUNNING CAMP',
  customCampaignLabel: '',
  trainingItems: ['穩健起步，讓跑步融入日常', '扎根訓練，建立穩定的跑步基礎', '專業課表，帶你安心起步'],
  enrollmentNote: '',
  feeNote: '費用與名額請透過 Instagram 諮詢',
  period: '1/7 - 3/25 (2/4停課一次)',
  startTime: '19:00',
  timeZone: 'Asia/Taipei',
  coachKeys: ['wuPeiCi'],
  registrationQuestion: { enabled: false, title: '', options: [], required: true },
}

const seedBilling: CourseBillingConfig = {
  scheduleReady: true,
  sessionDates: ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28', '2027-02-11', '2027-02-18', '2027-02-25', '2027-03-04', '2027-03-11', '2027-03-18', '2027-03-25'],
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
  { coachKey: 'wuPeiCi', displayName: '吳珮慈教練', published: true },
  { coachKey: 'chenShengQi', displayName: '總教練 陳盛琦', published: true },
]

export default function CourseDataPreviewClient() {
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
    <main data-write="none" className="admin-shell bg-[#f3f1ec] px-4 pb-24 pt-24 md:px-6">
      <div className="mx-auto max-w-5xl">
        <p className="rounded-2xl bg-amber-100 px-4 py-3 text-sm font-black leading-6 text-amber-950">預覽 · 不寫入資料庫 · 正式站不會變更</p>
        <h1 className="mt-4 text-3xl font-black leading-tight text-apple-gray-900 md:text-4xl">季度設定 · 課程資料</h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-apple-gray-600">示範班是目前招生季的 2027Q1週四新莊初階班。欄位旁寫著前台出現的位置。下面的前台對照用同一份畫面資料，套上正式站的顯示規則。</p>

        <div className="mt-6 rounded-[28px] border border-black/10 bg-white md:overflow-hidden md:rounded-lg">
          <div className="border-b border-black/10 px-4 py-5 md:px-6">
            <p className="text-xs font-black tracking-wide text-apple-gray-500">預覽示範班</p>
            <h2 className="mt-1 text-2xl font-black">2027 第一季課程資料</h2>
            <p className="mt-2 text-sm leading-6 text-apple-gray-500">不會儲存、不會發布，也不會改到已上線的開課時間、學員或角標。</p>
          </div>
          <div className="p-4 md:p-5">
            <CourseDataEditor
              english={false}
              seasonCode={seasonCode}
              draft={draft}
              setDraft={setDraft}
              capacity={capacity}
              setCapacity={setCapacity}
              billing={billing}
              setBilling={setBilling}
              classTimes={storedClassTimes}
              meetingPoints={storedMeetingPoints}
              coaches={coaches}
              previewSlug={previewSlug}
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
          <p className="max-w-3xl text-sm leading-6 text-apple-gray-600">以 2026/12/17 計算。上課時鐘仍是課表上的 {clock}，沒有改成簽到時間。</p>
          <article className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-black text-apple-gray-500">課表卡片</p>
            <h3 className="mt-2 text-base font-black">{cardTitle}</h3>
            <p className="mt-2 text-xs font-black text-apple-gray-700">{clock}</p>
            <p className="mt-2 text-xs font-bold text-apple-gray-600">{place} · {presented.meetingPoint}</p>
            <p className="mt-2 text-xs font-bold">{presented.publicPricing ? `剩餘 ${presented.publicPricing.sessionCount} 堂 · 新學員估算 ${presented.publicPricing.amountText}` : '沒有自動費用'}</p>
          </article>
          <article className="rounded-[1.5rem] border border-black/5 bg-apple-gray-50 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-apple-blue">{presented.campaignLabel}</p>
            <h3 className="mt-2 text-3xl font-black leading-tight">{presented.name}</h3>
            <p className="mt-3 text-base leading-7 text-apple-gray-600">{presented.slogan}</p>
            <p className="mt-4 text-xs font-bold text-apple-gray-400">適合對象</p>
            <p className="mt-1 text-sm font-semibold leading-6">{presented.targetAudience}</p>
            <p className="mt-4 text-xs font-bold uppercase text-apple-gray-400">本期訓練重點</p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {(presented.trainingItems ?? []).slice(0, 3).map((item, index) => <p key={item} className="text-sm font-black">0{index + 1} {item}</p>)}
            </div>
          </article>
          <article className="rounded-[1.5rem] bg-[#111] p-5 text-white">
            <h3 className="text-lg font-bold">上課地點</h3>
            <p className="mt-3 text-3xl font-black">{place}</p>
            <p className="mt-3 text-base">{presented.meetingPoint}</p>
            <p className="mt-4 text-sm leading-6 text-white/80">{presented.focus}</p>
            <dl className="mt-6 grid grid-cols-3 gap-4 text-sm">
              <div><dt className="text-white/70">上課星期</dt><dd className="mt-1 font-bold">{presented.weekday}</dd></div>
              <div><dt className="text-white/70">上課時間</dt><dd className="mt-1 font-bold">{clock}</dd></div>
              <div><dt className="text-white/70">課程週期</dt><dd className="mt-1 font-bold">{presented.period}</dd></div>
            </dl>
            {presented.enrollmentNote ? <p className="mt-4 text-sm font-bold text-amber-100">開班提醒：{presented.enrollmentNote}</p> : null}
            <p className="mt-4 text-sm leading-6">{pricing}</p>
          </article>
        </section>
      </div>
    </main>
  )
}
