'use client'

import { useEffect, useMemo, useState } from 'react'
import { normalizeWeekday, orderedWeekdays } from '@/lib/course-sort'
import {
  collectStoredCourseText,
  courseClosureStatusNote,
  coursePeriodDates,
  coursePeriodDayChoices,
  formatMonthDay,
  groupDatesByMonth,
  markCourseSessionDay,
  periodWithSelectedDates,
  sessionDayMark,
  splitClassTime,
  weekdayLabel,
  type SessionDayUpdate,
} from '@/lib/course-data-choices'

function choiceClass(selected: boolean) {
  return selected
    ? 'border-black bg-black text-white shadow-sm'
    : 'border-black/10 bg-white text-apple-gray-900'
}

function ChoiceNote({ label, where }: { label: string; where?: string }) {
  return (
    <span className="mb-2 block">
      <span className="block text-sm font-black leading-5 text-apple-gray-900">{label}</span>
      {where ? <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{where}</span> : null}
    </span>
  )
}

export function CourseDataChoiceFields({
  weekday,
  classTime,
  meetingPoint,
  targetAudience,
  focus,
  classTimes,
  meetingPoints,
  onWeekday,
  onClassTime,
  onMeetingPoint,
  onTargetAudience,
  onFocus,
  part = 'all',
  plain = false,
  whereWeekday,
  whereTime,
  whereMeeting,
  whereAudience,
  whereFocus,
}: {
  weekday: string
  classTime: string
  meetingPoint: string
  targetAudience: string
  focus: string
  classTimes: readonly string[]
  meetingPoints: readonly string[]
  onWeekday: (value: string) => void
  onClassTime: (value: string) => void
  onMeetingPoint: (value: string) => void
  onTargetAudience: (value: string) => void
  onFocus: (value: string) => void
  part?: 'all' | 'weekday' | 'meeting' | 'audience' | 'focus'
  plain?: boolean
  whereWeekday?: string
  whereTime?: string
  whereMeeting?: string
  whereAudience?: string
  whereFocus?: string
}) {
  const selectedWeekday = normalizeWeekday(weekday)
  const times = collectStoredCourseText([classTime, ...classTimes], 'time')
  const places = collectStoredCourseText([meetingPoint, ...meetingPoints])
  const [placesOpen, setPlacesOpen] = useState(false)
  const currentPlace = meetingPoint.trim() || '尚未選擇'

  const showWeekday = part === 'all' || part === 'weekday'
  const showMeeting = part === 'all' || part === 'meeting'
  const showAudience = part === 'all' || part === 'audience'
  const showFocus = part === 'all' || part === 'focus'
  const card = plain ? 'min-w-0 md:col-span-2' : 'rounded-[22px] border border-black/10 bg-white p-4 shadow-sm md:p-5'

  return (
    <div className={plain ? 'contents' : 'space-y-3 md:space-y-4'}>
      {showWeekday ? <section id="course-weekday-time" className={card}>
        {plain ? null : <SectionHeading index="1" title="星期與上課時間" detail="直接點選。不用打字。" />}
        {plain ? <ChoiceNote label="星期" where={whereWeekday} /> : null}
        <div role="radiogroup" aria-label="星期" className="grid grid-cols-3 gap-2 md:grid-cols-7">
          {orderedWeekdays.map((day) => {
            const selected = selectedWeekday === day
            return (
              <button
                key={day}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onWeekday(day)}
                className={`min-h-14 rounded-2xl border text-base font-black transition active:scale-[0.98] md:min-h-12 md:text-sm ${choiceClass(selected)}`}
              >
                {day}
              </button>
            )
          })}
        </div>
        {plain ? <div className="mt-4"><ChoiceNote label="上課時間" where={whereTime} /></div> : null}
        <div role="radiogroup" aria-label="上課時間" className="mt-3 flex flex-col gap-2 md:mt-4 md:flex-row md:flex-wrap">
          {times.map((time) => {
            const selected = classTime.trim() === time
            const parts = splitClassTime(time)
            return (
              <button
                key={time}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onClassTime(time)}
                className={`flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border px-4 text-left transition active:scale-[0.98] md:w-auto md:min-h-12 md:rounded-full md:px-4 ${choiceClass(selected)}`}
              >
                <span className="text-xl font-black tracking-tight md:text-base">{parts.time}</span>
                {parts.note ? <span className={`text-sm font-bold ${selected ? 'text-white/80' : 'text-apple-gray-500'}`}>{parts.note}</span> : null}
              </button>
            )
          })}
        </div>
      </section> : null}

      {showMeeting ? <section id="course-meeting-point" className={card}>
        {plain ? <ChoiceNote label="集合地點" where={whereMeeting} /> : <SectionHeading index="2" title="集合地點" detail="從已經用過的地點裡點選。" />}
        <div className={`md:hidden ${placesOpen ? 'relative z-40' : ''}`}>
          <button
            id="meeting-disclosure"
            type="button"
            aria-expanded={placesOpen}
            aria-controls="meeting-options"
            onClick={() => setPlacesOpen((open) => !open)}
            className="relative z-40 flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-black/15 bg-white px-4 text-left"
          >
            <span className="min-w-0">
              <span className="block text-xs font-bold text-apple-gray-500">目前集合地點</span>
              <span className="mt-0.5 block truncate text-base font-black">{currentPlace}</span>
            </span>
            <span className="shrink-0 text-sm font-black">{placesOpen ? '收合' : '展開'}</span>
          </button>
          {placesOpen ? (
            <>
              <button type="button" aria-label="關閉集合地點" className="fixed inset-0 z-30 bg-black/25" onClick={() => setPlacesOpen(false)} />
              <div id="meeting-options" role="radiogroup" aria-label="集合地點" className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-72 space-y-2 overflow-y-auto overscroll-contain rounded-2xl border border-black/10 bg-white p-2 shadow-[0_18px_44px_rgba(0,0,0,0.22)]">
                {places.map((place) => {
                  const selected = meetingPoint.trim() === place
                  return (
                    <button
                      key={place}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => { onMeetingPoint(place); setPlacesOpen(false) }}
                      className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-base font-black ${choiceClass(selected)}`}
                    >
                      <span className="min-w-0">{place}</span>
                      <span className={`shrink-0 text-xs font-black ${selected ? 'text-white' : 'text-apple-gray-400'}`}>{selected ? '已選' : '選擇'}</span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : null}
        </div>
        <div role="radiogroup" aria-label="集合地點" className="hidden gap-2 md:flex md:flex-row md:flex-wrap">
          {places.map((place) => {
            const selected = meetingPoint.trim() === place
            return (
              <button
                key={place}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onMeetingPoint(place)}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-black ${choiceClass(selected)}`}
              >
                {place}
              </button>
            )
          })}
        </div>
      </section> : null}

      {showAudience || showFocus ? <section id={part === 'focus' ? 'course-focus-field' : 'course-written-fields'} className={part === 'all' ? card : 'contents'}>
        {part === 'all' ? <SectionHeading index="3" title="適合對象與訓練方向" detail="這兩欄每班不同，仍要自己輸入。" /> : null}
        <div className={part === 'all' ? 'grid gap-3 md:grid-cols-2' : 'contents'}>
          {showAudience ? <label className={`block min-w-0 ${part === 'audience' ? 'md:col-span-2' : ''}`}>
            {plain || part === 'audience' ? <ChoiceNote label="適合對象" where={whereAudience} /> : <span className="mb-2 block text-sm font-black text-apple-gray-800 md:text-xs md:text-apple-gray-500">適合對象</span>}
            <textarea
              value={targetAudience}
              onChange={(event) => onTargetAudience(event.target.value)}
              maxLength={500}
              rows={4}
              className="apple-input min-h-28 resize-y text-base leading-7"
            />
          </label> : null}
          {showFocus ? <label className={`block min-w-0 ${part === 'focus' ? 'md:col-span-2' : ''}`}>
            {plain || part === 'focus' ? <ChoiceNote label="訓練方向" where={whereFocus} /> : <span className="mb-2 block text-sm font-black text-apple-gray-800 md:text-xs md:text-apple-gray-500">訓練方向</span>}
            <textarea
              value={focus}
              onChange={(event) => onFocus(event.target.value)}
              maxLength={300}
              rows={4}
              className="apple-input min-h-28 resize-y text-base leading-7"
            />
          </label> : null}
        </div>
      </section> : null}
    </div>
  )
}

export function CoursePeriodDateFields({
  period,
  seasonCode,
  onChange,
}: {
  period: string
  seasonCode: string
  onChange: (period: string) => void
}) {
  const parsed = coursePeriodDates(period, seasonCode)
  const [startDate, setStartDate] = useState(parsed.startDate)
  const [endDate, setEndDate] = useState(parsed.endDate)

  useEffect(() => {
    setStartDate(parsed.startDate)
    setEndDate(parsed.endDate)
  }, [parsed.startDate, parsed.endDate])

  function commit(nextStart: string, nextEnd: string) {
    if (!nextStart || !nextEnd) {
      setStartDate(nextStart)
      setEndDate(nextEnd)
      return
    }
    const next = periodWithSelectedDates(period, nextStart, nextEnd)
    const normalized = coursePeriodDates(next, seasonCode)
    setStartDate(normalized.startDate || nextStart)
    setEndDate(normalized.endDate || nextEnd)
    if (next !== period) onChange(next)
  }

  const closureNote = [...period.matchAll(/[（(][^）)]*停課[^）)]*[）)]/gu)].map((match) => match[0]).join(' ')

  return (
    <div className="course-period-dates min-w-0">
      <div className="grid min-w-0 grid-cols-1 gap-2 lg:grid-cols-2">
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-bold text-apple-gray-500">開始日期</span>
          <input
            type="date"
            value={startDate}
            onChange={(event) => commit(event.target.value, endDate)}
            className="apple-input block w-full min-w-0 max-w-full"
          />
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-bold text-apple-gray-500">結束日期</span>
          <input
            type="date"
            value={endDate}
            onChange={(event) => commit(startDate, event.target.value)}
            className="apple-input block w-full min-w-0 max-w-full"
          />
        </label>
      </div>
      {closureNote ? <p className="mt-2 text-xs font-semibold leading-5 text-apple-gray-500"><span>已保留停課說明：</span><span>{closureNote}</span></p> : null}
    </div>
  )
}

export function CourseSessionDayPicker({
  period,
  seasonCode,
  sessionDates,
  onChange,
  plain = false,
}: {
  period: string
  seasonCode: string
  sessionDates: readonly string[]
  onChange: (next: SessionDayUpdate) => void
  plain?: boolean
}) {
  const days = useMemo(() => coursePeriodDayChoices(period, seasonCode, sessionDates), [period, seasonCode, sessionDates])
  const groups = useMemo(() => groupDatesByMonth(days), [days])
  const [selected, setSelected] = useState('')
  const [daysOpen, setDaysOpen] = useState(false)
  const [hint, setHint] = useState(courseClosureStatusNote())
  const active = days.includes(selected) ? selected : ''
  const activeOpen = active ? sessionDayMark(active, sessionDates) === 'open' : true
  const monthColumns = groups.length >= 3 ? 'md:grid-cols-3' : groups.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-1'

  function selectDay(date: string) {
    setSelected(date)
    setHint(`${formatMonthDay(date)} ${weekdayLabel(date)}。再點下方按鈕標成停課或取消。`)
  }

  function apply(mark: 'closed' | 'open', intent: '停課' | '取消' | '恢復') {
    if (!active) {
      setHint('請先點選週期裡的一天。')
      return
    }
    onChange(markCourseSessionDay({ date: active, period, sessionDates, mark }))
    const label = formatMonthDay(active)
    setHint(intent === '取消'
      ? `已把 ${label} 用「取消」點選。寫進課程週期的仍是停課，因為現有資料沒有第二種狀態。`
      : intent === '恢復'
        ? `已恢復 ${label} 為開課。價格沒有重算。`
        : `已把 ${label} 標成停課，並寫進課程週期。價格沒有重算。`)
  }

  return (
    <section id="course-session-days" className={plain ? 'min-w-0 md:col-span-2' : 'rounded-[22px] border border-black/10 bg-white p-4 shadow-sm md:p-5'}>
        {plain ? (
          <div className="mb-4">
            <h4 className="text-sm font-black text-apple-gray-900">週期內的上課日</h4>
            <p className="mt-1 text-xs font-semibold leading-5 text-apple-gray-500">點一天，再標成停課或取消。前台不逐日列出；停課寫進課程週期，剩餘堂數出現在課表與費用句子。</p>
          </div>
        ) : <SectionHeading index="4" title="週期內的上課日" detail="點一天，再標成停課或取消。" />}
      <p className="rounded-2xl bg-[#f6f4ef] px-4 py-3 text-sm font-bold leading-6 text-apple-gray-800" data-period-result>
        課程週期：{period || '尚未填寫'}
      </p>
      <p className="mt-2 text-sm font-bold text-apple-gray-500">收費課次 {sessionDates.length} 堂。點選不會重算價格，也不會立刻儲存。</p>
      {groups.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-black/15 px-4 py-6 text-sm font-bold leading-6 text-apple-gray-500">課程週期需要有開始和結束，例如 1/7 - 3/25，才列得出上課日。</p>
      ) : (
        <>
          <div className="mt-4 md:hidden">
            <button
              id="date-disclosure"
              type="button"
              aria-expanded={daysOpen}
              aria-controls="date-options"
              onClick={() => setDaysOpen((open) => !open)}
              className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-black/15 bg-white px-4 text-left"
            >
              <span className="min-w-0">
                <span className="block text-xs font-bold text-apple-gray-500">上課日</span>
                <span className="mt-0.5 block truncate text-base font-black">{active ? `${formatMonthDay(active)} ${weekdayLabel(active)} · ${activeOpen ? '開課' : '停課'}` : '點此展開，捲動選擇日期'}</span>
              </span>
              <span className="shrink-0 text-sm font-black">{daysOpen ? '收合' : '展開'}</span>
            </button>
            {daysOpen ? (
              <div id="date-options" className="mt-2 max-h-64 space-y-2 overflow-y-auto overscroll-contain rounded-2xl border border-black/10 bg-[#f7f6f3] p-2">
                {days.map((date) => (
                  <DayChoice key={date} date={date} sessionDates={sessionDates} pressed={active === date} compact={false} onSelect={() => selectDay(date)} />
                ))}
              </div>
            ) : null}
          </div>
          <div id="course-date-grid" className={`mt-4 hidden gap-3 md:grid ${monthColumns}`}>
            {groups.map((group) => (
              <div key={group.key} className="min-w-0">
                <h4 className="mb-1.5 text-xs font-black tracking-wide text-apple-gray-500">{group.label}</h4>
                <div className="grid grid-cols-2 gap-1.5">
                  {group.dates.map((date) => (
                    <DayChoice key={date} date={date} sessionDates={sessionDates} pressed={active === date} compact onSelect={() => selectDay(date)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="mt-4 grid gap-2 md:grid-cols-3">
        <button type="button" onClick={() => apply('closed', '停課')} className="min-h-14 rounded-2xl bg-amber-800 px-4 text-base font-black text-white active:scale-[0.98]">標成停課</button>
        <button type="button" onClick={() => apply('closed', '取消')} className="min-h-14 rounded-2xl border-2 border-amber-800 bg-white px-4 text-base font-black text-amber-950 active:scale-[0.98]">標成取消</button>
        <button type="button" onClick={() => apply('open', '恢復')} className="min-h-14 rounded-2xl border border-emerald-700 bg-emerald-50 px-4 text-base font-black text-emerald-900 active:scale-[0.98]">恢復開課</button>
      </div>
      <p role="status" className="mt-3 text-sm font-bold leading-6 text-apple-gray-700">{hint}</p>
    </section>
  )
}

function DayChoice({
  date,
  sessionDates,
  pressed,
  compact,
  onSelect,
}: {
  date: string
  sessionDates: readonly string[]
  pressed: boolean
  compact: boolean
  onSelect: () => void
}) {
  const open = sessionDayMark(date, sessionDates) === 'open'
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onSelect}
      className={`flex items-center justify-between gap-2 border text-left ${compact ? 'min-h-11 rounded-xl px-2.5 py-1.5' : 'min-h-14 w-full rounded-xl px-4'} ${pressed ? 'border-black ring-2 ring-black' : 'border-black/10'} ${open ? 'bg-white' : 'bg-amber-50'}`}
    >
      <span className="min-w-0">
        <span className={`block font-black leading-none ${compact ? 'text-sm' : 'text-lg'}`}>{formatMonthDay(date)}</span>
        <span className="mt-0.5 block text-[11px] font-bold text-apple-gray-500">{weekdayLabel(date)}</span>
      </span>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black ${open ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-200 text-amber-950'}`}>{open ? '開課' : '停課'}</span>
    </button>
  )
}

function SectionHeading({ index, title, detail }: { index: string; title: string; detail: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-black text-base font-black text-white md:h-8 md:w-8 md:rounded-xl md:text-sm">{index}</span>
      <span>
        <span className="block text-lg font-black leading-6 text-apple-gray-900 md:text-base">{title}</span>
        <span className="mt-0.5 block text-sm font-semibold leading-5 text-apple-gray-500 md:text-xs">{detail}</span>
      </span>
    </div>
  )
}
