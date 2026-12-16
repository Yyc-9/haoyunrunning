'use client'

import { useState } from 'react'
import { CourseDataChoiceFields, CoursePeriodDateFields, CourseSessionDayPicker } from '@/components/admin/CourseDataEntry'
import { buildWeeklySessionDates } from '@/lib/course-pricing'
import { storedClassTimes, storedMeetingPoints, type SessionDayUpdate } from '@/lib/course-data-choices'

const seasonCode = '2027-Q1'
const initialPeriod = '1/7 - 3/25 (2/4停課一次)'
const initialDates = buildWeeklySessionDates(initialPeriod, seasonCode)

export default function CourseDataPreviewClient() {
  const [weekday, setWeekday] = useState('週四')
  const [classTime, setClassTime] = useState('19:27（1.5-2 小時）')
  const [meetingPoint, setMeetingPoint] = useState('竹市體育場')
  const [targetAudience, setTargetAudience] = useState('已能完成 5–10KM、想建立穩定跑步習慣的跑者。')
  const [focus, setFocus] = useState('呼吸節奏、跑姿觀念與運動習慣建立')
  const [period, setPeriod] = useState(initialPeriod)
  const [sessionDates, setSessionDates] = useState(initialDates)
  const [prices] = useState({ returningFullPrice: 5400, newFullPrice: 6000, returningLateRate: 450, standardLateRate: 500 })

  function applySessionChange(next: SessionDayUpdate) {
    setPeriod(next.period)
    setSessionDates(next.sessionDates)
  }

  return (
    <main data-write="none" className="bg-[#f3f1ec] px-4 pb-24 pt-24 md:bg-white md:px-6">
      <div className="mx-auto max-w-5xl">
        <p className="rounded-2xl bg-amber-100 px-4 py-3 text-sm font-black leading-6 text-amber-950">預覽 · 不寫入資料庫 · 正式站不會變更</p>
        <h1 className="mt-4 text-3xl font-black leading-tight text-apple-gray-900 md:text-4xl">季度設定 · 課程資料</h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-apple-gray-600">這是超級管理員編輯班級用的預覽。示範班只存在這個畫面。星期、上課時間和集合地點用點選；適合對象和訓練方向仍可輸入；計價區可點週期裡的一天標成停課或取消。</p>

        <div className="mt-6 rounded-[28px] border border-black/10 bg-[#f7f6f3] md:overflow-hidden md:rounded-lg md:bg-white">
          <div className="border-b border-black/10 bg-white px-4 py-5 md:px-6">
            <p className="text-xs font-black tracking-wide text-apple-gray-500">預覽示範班</p>
            <h2 className="mt-1 text-2xl font-black">課程資料</h2>
            <p className="mt-2 text-sm leading-6 text-apple-gray-500">不會儲存、不會發布，也不會改到已上線的開課時間、學員見證或角標。</p>
          </div>
          <div className="space-y-4 p-4 md:p-6">
            <CourseDataChoiceFields
              weekday={weekday}
              classTime={classTime}
              meetingPoint={meetingPoint}
              targetAudience={targetAudience}
              focus={focus}
              classTimes={storedClassTimes}
              meetingPoints={storedMeetingPoints}
              onWeekday={setWeekday}
              onClassTime={setClassTime}
              onMeetingPoint={setMeetingPoint}
              onTargetAudience={setTargetAudience}
              onFocus={setFocus}
            />

            <section id="course-period-dates" className="rounded-[22px] border border-black/10 bg-white p-4 shadow-sm md:p-5">
              <h3 className="text-lg font-black">課程週期</h3>
              <p className="mt-1 text-sm leading-6 text-apple-gray-500">開始和結束分開點選。已寫在週期裡的停課說明會留著。</p>
              <div className="mt-4">
                <CoursePeriodDateFields period={period} seasonCode={seasonCode} onChange={setPeriod} />
              </div>
              <p className="mt-3 text-sm font-bold leading-6 text-apple-gray-700" data-period-preview>目前週期：{period}</p>
              <button
                type="button"
                onClick={() => setSessionDates(buildWeeklySessionDates(period, seasonCode))}
                className="mt-3 inline-flex min-h-12 items-center rounded-full border border-black/10 bg-white px-4 text-sm font-black"
              >
                依課程週期重建日期
              </button>
              <p className="mt-3 text-sm font-bold leading-6 text-apple-gray-700" data-rebuilt-dates>重建後上課日：{sessionDates.join('、') || '尚無'}</p>
            </section>

            <div id="course-pricing-block" className="space-y-4">
            <section className="rounded-[22px] border border-black/10 bg-white p-4 shadow-sm md:p-5">
              <h3 className="text-lg font-black">報名計價設定</h3>
              <p className="mt-1 text-sm leading-6 text-apple-gray-500">下面的價格是預覽用的固定數字。點選停課或取消不會改它們，也不會送到資料庫。</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <PriceField label="舊生整季價格" value={prices.returningFullPrice} />
                <PriceField label="新生整季價格" value={prices.newFullPrice} />
                <PriceField label="舊生插班每堂" value={prices.returningLateRate} />
                <PriceField label="無推薦人插班每堂" value={prices.standardLateRate} />
              </div>
            </section>

            <CourseSessionDayPicker
              period={period}
              seasonCode={seasonCode}
              sessionDates={sessionDates}
              onChange={applySessionChange}
            />
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

function PriceField({ label, value }: { label: string; value: number }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black text-apple-gray-500">{label}</span>
      <input readOnly value={value} aria-readonly="true" className="apple-input bg-[#f7f6f3] font-black" />
    </label>
  )
}
