'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { replaceClassTimeClock, splitClassTime } from '@/lib/course-data-choices'
import { displayCourseTime } from '@/lib/course-sort'

const ITEM_HEIGHT = 44
const VISIBLE_COUNT = 5
const PAD = ITEM_HEIGHT * Math.floor(VISIBLE_COUNT / 2)
const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))

function clockParts(classTime: string) {
  const clock = displayCourseTime(classTime)
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clock)
  if (!match) return { hour: '19', minute: '00' }
  return { hour: match[1], minute: match[2] }
}

export function ClassTimeWheelPicker({
  classTime,
  onClassTime,
}: {
  classTime: string
  onClassTime: (value: string) => void
}) {
  const { hour, minute } = clockParts(classTime)
  const note = splitClassTime(classTime).note
  const selected = `${hour}:${minute}`

  return (
    <div className="class-time-wheel min-w-0 max-w-full md:col-span-2" data-class-time-wheel="">
      <p className="text-sm font-black leading-5 text-apple-gray-900">上課時間</p>
      <p className="mt-1 text-xs font-bold leading-5 text-apple-gray-600">上下滑動分別選擇幾點與幾分。電腦可用滾輪、拖曳或方向鍵。</p>
      <p className="mt-3 text-3xl font-black tracking-tight text-apple-gray-950" data-selected-class-time="">
        {selected}
      </p>
      {note ? <p className="mt-1 text-xs font-bold leading-5 text-apple-gray-600">時長說明會保留：{note}</p> : null}
      <div className="mt-3 grid min-w-0 max-w-full grid-cols-2 gap-3">
        <WheelColumn
          label="幾點"
          unit="時"
          values={hours}
          value={hour}
          testId="hour"
          onChange={(nextHour) => onClassTime(replaceClassTimeClock(classTime, Number(nextHour), Number(minute)))}
        />
        <WheelColumn
          label="幾分"
          unit="分"
          values={minutes}
          value={minute}
          testId="minute"
          onChange={(nextMinute) => onClassTime(replaceClassTimeClock(classTime, Number(hour), Number(nextMinute)))}
        />
      </div>
    </div>
  )
}

function WheelColumn({
  label,
  unit,
  values,
  value,
  testId,
  onChange,
}: {
  label: string
  unit: string
  values: readonly string[]
  value: string
  testId: 'hour' | 'minute'
  onChange: (value: string) => void
}) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const ignoreScroll = useRef(false)
  const userScrolling = useRef(false)
  const frame = useRef(0)
  const settleTimer = useRef<number>(0)
  const labelId = useId()
  const [ready, setReady] = useState(false)
  const selectedIndex = Math.max(0, values.indexOf(value))
  const previewItems = [-2, -1, 0, 1, 2].map((offset) => values[selectedIndex + offset] ?? '')

  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el || userScrolling.current) return
    const top = selectedIndex * ITEM_HEIGHT
    if (Math.abs(el.scrollTop - top) >= 1) {
      ignoreScroll.current = true
      el.scrollTop = top
    }
    setReady(true)
    const timer = window.setTimeout(() => {
      ignoreScroll.current = false
    }, 80)
    return () => window.clearTimeout(timer)
  }, [selectedIndex])

  useEffect(() => () => {
    window.cancelAnimationFrame(frame.current)
    window.clearTimeout(settleTimer.current)
  }, [])

  function readIndex(el: HTMLDivElement) {
    return Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT)))
  }

  function commitIndex(index: number, smooth: boolean) {
    const el = scrollerRef.current
    const next = values[index]
    if (!el || !next) return
    if (next !== value) onChange(next)
    const top = index * ITEM_HEIGHT
    if (Math.abs(el.scrollTop - top) <= 1) return
    ignoreScroll.current = true
    el.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      ignoreScroll.current = false
      userScrolling.current = false
    }, smooth ? 220 : 80)
  }

  function handleScroll() {
    const el = scrollerRef.current
    if (!el || ignoreScroll.current) return
    userScrolling.current = true
    window.cancelAnimationFrame(frame.current)
    frame.current = window.requestAnimationFrame(() => {
      const next = values[readIndex(el)]
      if (next && next !== value) onChange(next)
    })
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      if (!scrollerRef.current || ignoreScroll.current) return
      commitIndex(readIndex(scrollerRef.current), true)
    }, 90)
  }

  function move(delta: number) {
    const index = Math.max(0, values.indexOf(value))
    commitIndex(Math.max(0, Math.min(values.length - 1, index + delta)), true)
  }

  return (
    <div className="min-w-0">
      <p id={labelId} className="mb-2 text-center text-xs font-black text-apple-gray-500">{label}</p>
      <div className="relative h-[220px] overflow-hidden rounded-2xl border border-black/10 bg-white">
        <div className="pointer-events-none absolute inset-x-2 top-1/2 z-10 h-11 -translate-y-1/2 rounded-xl bg-black/[0.06]" />
        {ready ? null : (
          <div className="relative z-20 flex h-full flex-col justify-center" aria-hidden="true">
            {previewItems.map((item, index) => (
              <div
                key={`${item}-${index}`}
                className={`flex h-11 items-center justify-center text-xl font-black tabular-nums ${index === 2 ? 'text-apple-gray-950' : 'text-apple-gray-400'}`}
              >
                {item}
              </div>
            ))}
          </div>
        )}
        <div
          ref={scrollerRef}
          role="listbox"
          aria-labelledby={labelId}
          tabIndex={0}
          data-wheel={testId}
          onScroll={handleScroll}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              move(1)
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault()
              move(-1)
            }
          }}
          className={`absolute inset-0 z-20 snap-y snap-mandatory overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${ready ? '' : 'pointer-events-none opacity-0'}`}
          style={{ paddingTop: PAD, paddingBottom: PAD, touchAction: 'pan-y' }}
        >
          {values.map((item) => {
            const selected = item === value
            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onChange(item)}
                className={`flex h-11 w-full snap-center items-center justify-center text-xl font-black tabular-nums ${selected ? 'text-apple-gray-950' : 'text-apple-gray-400'}`}
              >
                {item}
              </button>
            )
          })}
        </div>
      </div>
      <p className="mt-1 text-center text-xs font-bold text-apple-gray-500">{unit}</p>
    </div>
  )
}
