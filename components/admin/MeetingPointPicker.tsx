'use client'

import { useMemo, useState } from 'react'
import { meetingPointGroups, trackVenueCountyOrder } from '@/lib/track-venues'

const fieldClass = 'meeting-point-field apple-input'

function choiceClass(selected: boolean) {
  return selected
    ? 'border-[#0c7887] bg-[#0c7887] text-white'
    : 'border-[rgb(9_45_58_/_14%)] bg-white text-[#092d3a] hover:bg-[rgb(21_151_168_/_10%)]'
}

export function MeetingPointPicker({
  meetingPoint,
  meetingPoints,
  onMeetingPoint,
  whereMeeting,
  plain = false,
}: {
  meetingPoint: string
  meetingPoints: readonly string[]
  onMeetingPoint: (value: string) => void
  whereMeeting?: string
  plain?: boolean
}) {
  const [placesOpen, setPlacesOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [county, setCounty] = useState('all')
  const [customPlace, setCustomPlace] = useState('')
  const currentPlace = meetingPoint.trim() || '尚未選擇'
  const groups = useMemo(
    () => meetingPointGroups({ query, county, stored: meetingPoints, current: meetingPoint }),
    [county, meetingPoint, meetingPoints, query],
  )

  function choose(place: string) {
    onMeetingPoint(place)
    setPlacesOpen(false)
  }

  function applyCustom() {
    const next = customPlace.trim()
    if (!next) return
    onMeetingPoint(next)
    setCustomPlace('')
    setPlacesOpen(false)
  }

  const filters = (
    <div className="grid gap-2">
      <label className="block min-w-0">
        <span className="mb-1 block text-xs font-bold text-apple-gray-500">搜尋田徑場</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={fieldClass}
          placeholder="輸入場地或縣市"
          aria-label="搜尋田徑場"
        />
      </label>
      <label className="block min-w-0">
        <span className="mb-1 block text-xs font-bold text-apple-gray-500">依縣市篩選</span>
        <select value={county} onChange={(event) => setCounty(event.target.value)} className={fieldClass} aria-label="依縣市篩選">
          <option value="all">全部縣市</option>
          <option value="常用">常用</option>
          {trackVenueCountyOrder.map((item) => <option key={item} value={item}>{item}</option>)}
          <option value="已用過">已用過的其他地點</option>
        </select>
      </label>
    </div>
  )

  const list = (
    <div role="radiogroup" aria-label="集合地點" className="max-h-80 space-y-3 overflow-y-auto overscroll-contain">
      {groups.length ? groups.map((group) => (
        <section key={group.title}>
          <h4 className="mb-1.5 text-xs font-black tracking-wide text-[#0c7887]">{group.title}</h4>
          <div className="space-y-2">
            {group.options.map((place) => {
              const selected = meetingPoint.trim() === place
              return (
                <button
                  key={`${group.title}-${place}`}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => choose(place)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3 text-left text-sm font-black ${choiceClass(selected)}`}
                >
                  <span className="min-w-0">{place}</span>
                  <span className={`shrink-0 text-xs font-black ${selected ? 'text-white' : 'text-[#0c7887]'}`}>{selected ? '已選' : '選擇'}</span>
                </button>
              )
            })}
          </div>
        </section>
      )) : <p className="rounded-xl border border-dashed border-[rgb(9_45_58_/_14%)] px-3 py-4 text-sm font-bold text-[#092d3a]">沒有符合的田徑場。可以在下方手填其他地點。</p>}
    </div>
  )

  const custom = (
    <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <label className="block min-w-0">
        <span className="mb-1 block text-xs font-bold text-apple-gray-500">其他地點</span>
        <input
          value={customPlace}
          onChange={(event) => setCustomPlace(event.target.value)}
          className={fieldClass}
          placeholder="清單沒有的地點可以手填"
          aria-label="其他地點"
          maxLength={300}
        />
      </label>
      <button type="button" onClick={applyCustom} className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#092d3a] px-4 py-2.5 text-sm font-black text-white sm:w-auto">使用這個地點</button>
    </div>
  )

  return (
    <section id="course-meeting-point" className={plain ? 'min-w-0 md:col-span-2' : 'rounded-[22px] border border-[rgb(9_45_58_/_12%)] bg-[#f4f7f8] p-4 shadow-sm md:p-5'} data-meeting-picker>
      <style>{`
        [data-meeting-picker] .meeting-point-field.apple-input {
          border-color: rgb(9 45 58 / 12%);
          background: #fff;
          color: #092d3a;
        }
        [data-meeting-picker] .meeting-point-field.apple-input:focus {
          border-color: #1597a8;
          box-shadow: 0 0 0 3px #1597a8;
          outline: none;
        }
      `}</style>
      {plain ? (
        <span className="mb-2 block">
          <span className="block text-sm font-black leading-5 text-apple-gray-900">集合地點</span>
          {whereMeeting ? <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{whereMeeting}</span> : null}
        </span>
      ) : (
        <div className="mb-4">
          <span className="block text-lg font-black leading-6 text-apple-gray-900 md:text-base">集合地點</span>
          <span className="mt-0.5 block text-sm font-semibold leading-5 text-apple-gray-500 md:text-xs">常用田徑場在最上面。其他公共田徑場依縣市排列，也可以搜尋或手填。</span>
        </div>
      )}
      <p className="mb-3 text-xs font-bold leading-5 text-apple-gray-700"><span>目前集合地點</span><span>：{currentPlace}</span></p>
      <p className="mb-3 text-xs font-semibold leading-5 text-apple-gray-500">點選只改這個畫面上的集合地點。已存的班級地點文字不會被改寫，要按儲存才會寫入。</p>

      <div className={`md:hidden ${placesOpen ? 'relative z-40' : ''}`}>
        <button
          id="meeting-disclosure"
          type="button"
          aria-expanded={placesOpen}
          aria-controls="meeting-options"
          onClick={() => setPlacesOpen((open) => !open)}
          className="relative z-40 flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-[rgb(9_45_58_/_14%)] bg-white px-4 text-left text-[#092d3a]"
        >
          <span className="min-w-0">
            <span className="block text-xs font-bold text-[#0c7887]">目前集合地點</span>
            <span className="mt-0.5 block truncate text-base font-black">{currentPlace}</span>
          </span>
          <span className="shrink-0 text-sm font-black text-[#0c7887]">{placesOpen ? '收合' : '展開'}</span>
        </button>
        {placesOpen ? (
          <>
            <button type="button" aria-label="關閉集合地點" className="fixed inset-0 z-30 bg-black/25" onClick={() => setPlacesOpen(false)} />
            <div id="meeting-options" className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 space-y-3 rounded-2xl border border-[rgb(9_45_58_/_12%)] bg-[#f4f7f8] p-3 shadow-[0_18px_44px_rgba(9,45,58,0.18)]">
              {filters}
              {list}
              {custom}
            </div>
          </>
        ) : null}
      </div>

      <div className="hidden rounded-2xl border border-[rgb(9_45_58_/_12%)] bg-[#f4f7f8] p-3 md:block">
        {filters}
        <div className="mt-3">{list}</div>
        {custom}
      </div>
    </section>
  )
}
