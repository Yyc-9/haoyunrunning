'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { parseClassTimeRange, shiftClassTimeRange } from '@/lib/course-data-choices'

const ITEM_HEIGHT = 36
const VISIBLE_COUNT = 3
const PAD = ITEM_HEIGHT * Math.floor(VISIBLE_COUNT / 2)
const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))

function itemStyle(index: number, scrollTop: number): CSSProperties {
  const relative = index - scrollTop / ITEM_HEIGHT
  const distance = Math.min(Math.abs(relative), 2.2)
  return {
    transform: `translateY(${relative * -1.5}px) scale(${1 - distance * 0.12})`,
    opacity: Math.max(0.34, 1 - distance * 0.28),
  }
}

export function ClassTimeWheelPicker({
  classTime,
  onClassTime,
}: {
  classTime: string
  onClassTime: (value: string) => void
}) {
  const range = parseClassTimeRange(classTime)
  const selected = `${range.start}-${range.end}`

  function update(next: { startHour?: number; startMinute?: number; endHour?: number; endMinute?: number }) {
    onClassTime(shiftClassTimeRange(classTime, next))
  }

  return (
    <div className="class-time-wheel min-w-0 max-w-full md:col-span-2" data-class-time-wheel="" data-wheel-style="range" data-wheel-rows="3">
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        <p className="text-sm font-black leading-5 text-apple-gray-900">上課時間</p>
        <p className="text-sm font-black tabular-nums text-apple-gray-950" data-selected-class-time="">{selected}</p>
      </div>
      <div className="relative mt-2 h-[108px] w-full max-w-[340px] overflow-hidden rounded-[22px] bg-[#f3f1ec]">
        <div className="pointer-events-none absolute inset-x-2 top-1/2 z-10 h-9 -translate-y-1/2 rounded-full bg-black/[0.08]" />
        <div className="relative z-20 flex h-full items-center justify-center gap-0.5">
          <WheelColumn label="開始幾點" values={hours} value={range.start.slice(0, 2)} testId="start-hour" onChange={(hour) => update({ startHour: Number(hour) })} />
          <span className="shrink-0 text-lg font-black text-apple-gray-800">:</span>
          <WheelColumn label="開始幾分" values={minutes} value={range.start.slice(3, 5)} testId="start-minute" onChange={(minute) => update({ startMinute: Number(minute) })} />
          <span className="shrink-0 px-0.5 text-lg font-black text-apple-gray-800">-</span>
          <WheelColumn label="結束幾點" values={hours} value={range.end.slice(0, 2)} testId="end-hour" onChange={(hour) => update({ endHour: Number(hour) })} />
          <span className="shrink-0 text-lg font-black text-apple-gray-800">:</span>
          <WheelColumn label="結束幾分" values={minutes} value={range.end.slice(3, 5)} testId="end-minute" onChange={(minute) => update({ endMinute: Number(minute) })} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-6 bg-gradient-to-b from-[#f3f1ec] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-6 bg-gradient-to-t from-[#f3f1ec] to-transparent" />
      </div>
    </div>
  )
}

function WheelColumn({
  label,
  values,
  value,
  testId,
  onChange,
}: {
  label: string
  values: readonly string[]
  value: string
  testId: 'start-hour' | 'start-minute' | 'end-hour' | 'end-minute'
  onChange: (value: string) => void
}) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const ignoreScroll = useRef(false)
  const userScrolling = useRef(false)
  const frame = useRef(0)
  const settleTimer = useRef<number>(0)
  const drag = useRef<{ pointerId: number; startY: number; startScroll: number; moved: boolean } | null>(null)
  const labelId = useId()
  const selectedIndex = Math.max(0, values.indexOf(value))
  const [scrollTop, setScrollTop] = useState(selectedIndex * ITEM_HEIGHT)
  const [ready, setReady] = useState(false)
  const previewItems = [-1, 0, 1].map((offset) => ({
    item: values[selectedIndex + offset] ?? '',
    index: selectedIndex + offset,
  }))

  useLayoutEffect(() => {
    const alignScroller = () => {
      const el = scrollerRef.current
      if (!el || userScrolling.current) return
      const top = selectedIndex * ITEM_HEIGHT
      ignoreScroll.current = true
      el.scrollTop = top
      setScrollTop(el.scrollTop)
    }
    alignScroller()
    setReady(true)
    const frameId = window.requestAnimationFrame(() => alignScroller())
    const timer = window.setTimeout(() => {
      alignScroller()
      ignoreScroll.current = false
    }, 80)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(timer)
    }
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
    if (Math.abs(el.scrollTop - top) <= 1) {
      setScrollTop(top)
      return
    }
    ignoreScroll.current = true
    el.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      ignoreScroll.current = false
      userScrolling.current = false
      if (scrollerRef.current) setScrollTop(scrollerRef.current.scrollTop)
    }, smooth ? 220 : 80)
  }

  function syncFromScroll() {
    const el = scrollerRef.current
    if (!el) return
    setScrollTop(el.scrollTop)
    const next = values[readIndex(el)]
    if (next && next !== value) onChange(next)
  }

  function handleScroll() {
    const el = scrollerRef.current
    if (!el || ignoreScroll.current) return
    userScrolling.current = true
    window.cancelAnimationFrame(frame.current)
    frame.current = window.requestAnimationFrame(syncFromScroll)
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      if (!scrollerRef.current || ignoreScroll.current || drag.current) return
      commitIndex(readIndex(scrollerRef.current), true)
    }, 90)
  }

  function move(delta: number) {
    const index = Math.max(0, values.indexOf(value))
    commitIndex(Math.max(0, Math.min(values.length - 1, index + delta)), true)
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return
    const el = scrollerRef.current
    if (!el) return
    drag.current = { pointerId: event.pointerId, startY: event.clientY, startScroll: el.scrollTop, moved: false }
    el.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current
    const el = scrollerRef.current
    if (!current || !el || current.pointerId !== event.pointerId) return
    const delta = event.clientY - current.startY
    if (Math.abs(delta) > 3) current.moved = true
    if (!current.moved) return
    userScrolling.current = true
    el.scrollTop = current.startScroll - delta
    setScrollTop(el.scrollTop)
    const next = values[readIndex(el)]
    if (next && next !== value) onChange(next)
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current
    const el = scrollerRef.current
    if (!current || current.pointerId !== event.pointerId) return
    drag.current = null
    if (el?.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId)
    if (!el || !current.moved) return
    commitIndex(readIndex(el), true)
  }

  return (
    <div className="relative h-[108px] w-11 shrink-0">
      <span id={labelId} className="sr-only">{label}</span>
      {ready ? null : (
        <div className="flex h-full flex-col justify-center" aria-hidden="true">
          {previewItems.map(({ item, index }) => (
            <div
              key={`${item}-${index}`}
              className={`flex h-9 items-center justify-center text-[20px] font-black tabular-nums ${index === selectedIndex ? 'text-apple-gray-950' : 'text-apple-gray-600'}`}
              style={item ? itemStyle(index, selectedIndex * ITEM_HEIGHT) : undefined}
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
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
        className={`absolute inset-0 snap-y snap-mandatory overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${ready ? '' : 'pointer-events-none opacity-0'}`}
        style={{ paddingTop: PAD, paddingBottom: PAD, touchAction: 'pan-y' }}
      >
        {values.map((item, index) => {
          const selected = item === value
          return (
            <button
              key={item}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => onChange(item)}
              className={`flex h-9 w-full snap-center items-center justify-center text-[20px] font-black tabular-nums ${selected ? 'text-black' : 'text-apple-gray-600'}`}
              style={itemStyle(index, scrollTop)}
            >
              {item}
            </button>
          )
        })}
      </div>
    </div>
  )
}
