'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Clock3, MapPin } from 'lucide-react'
import { useLanguage } from '@/app/language-context'
import { useSiteContent } from '@/app/site-content-provider'
import { compareCourses, courseMatchesCity, displayCourseCityFilter, displayCourseLocation, displayCourseTime, getCourseCityOptions, normalizeWeekday, orderedWeekdays } from '@/lib/course-sort'
import { formatCourseWeekday } from '@/lib/course-weekday'
import { toEnglishWebsiteText } from '@/lib/english-website'
import { courseTimetableName } from '@/lib/course-name'
import { coursePublicPath } from '@/lib/public-course-slugs'
import { CourseScheduleBadge } from '@/components/CourseScheduleBadge'
import { decodeScheduleBadgePreview, SCHEDULE_BADGE_PREVIEW_KEY, SCHEDULE_BADGE_PREVIEW_PARAM, scheduleBadgePreviewNotice, type ScheduleBadge } from '@/lib/schedule-badge'

const weekdays = orderedWeekdays

type LevelFilter = 'all' | 'beginner' | 'advanced' | 'elite'

function getCourseLevel(name: string): Exclude<LevelFilter, 'all'> {
  if (name.includes('初心') || name.includes('初階') || name.includes('初阶')) return 'beginner'
  if (name.includes('PB')) return 'elite'
  return 'advanced'
}

function getCourseTone(level: Exclude<LevelFilter, 'all'>) {
  if (level === 'beginner') {
    return 'border-sky-200 bg-sky-50 text-sky-950 hover:border-sky-300'
  }
  if (level === 'elite') {
    return 'border-amber-300 bg-amber-50 text-amber-950 hover:border-amber-400 hover:bg-amber-100'
  }
  return 'border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-300'
}

export default function CoursesTable() {
  const { language } = useLanguage()
  const { sourceCourses: courses } = useSiteContent()
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [badgePreview, setBadgePreview] = useState<Record<string, ScheduleBadge> | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.has(SCHEDULE_BADGE_PREVIEW_PARAM)
      ? decodeScheduleBadgePreview(params.get(SCHEDULE_BADGE_PREVIEW_PARAM))
      : null
    if (fromQuery) {
      setBadgePreview(fromQuery)
      return
    }
    try {
      const stored = decodeScheduleBadgePreview(sessionStorage.getItem(SCHEDULE_BADGE_PREVIEW_KEY))
      if (stored && Object.keys(stored).length) setBadgePreview(stored)
    } catch {
      // Ignore storage failures in private browsing contexts.
    }
  }, [])

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('goodluck-courses-view')
      if (saved) {
        const parsed = JSON.parse(saved) as { levelFilter?: LevelFilter; cityFilter?: string; scrollY?: number }
        if (parsed.levelFilter && ['all', 'beginner', 'advanced', 'elite'].includes(parsed.levelFilter)) setLevelFilter(parsed.levelFilter)
        if (parsed.cityFilter && !/[、,，/／]/.test(parsed.cityFilter)) setCityFilter(parsed.cityFilter)
        if (typeof parsed.scrollY === 'number') window.requestAnimationFrame(() => window.scrollTo({ top: parsed.scrollY }))
      }
    } catch {
      // Ignore storage failures in private browsing contexts.
    }
  }, [])

  useEffect(() => {
    const persistView = () => {
      try {
        sessionStorage.setItem('goodluck-courses-view', JSON.stringify({ levelFilter, cityFilter, scrollY: window.scrollY }))
      } catch {
        // Ignore storage failures in private browsing contexts.
      }
    }

    persistView()
    window.addEventListener('scroll', persistView, { passive: true })
    return () => {
      persistView()
      window.removeEventListener('scroll', persistView)
    }
  }, [cityFilter, levelFilter])

  const localeText = (text: string) => language === 'en' ? toEnglishWebsiteText(text) : language === 'zh-CN' ? text.replaceAll('週', '周') : text.replaceAll('周', '週')
  const weekdayText = (text: string) => formatCourseWeekday(localeText(text), language)
  const cities = useMemo(() => getCourseCityOptions(courses.map((course) => course.location)), [courses])
  const filteredCourses = useMemo(() => courses.filter((course) => {
    if (levelFilter !== 'all' && getCourseLevel(course.name) !== levelFilter) return false
    if (!courseMatchesCity(course.location, cityFilter)) return false
    return true
  }).sort(compareCourses), [cityFilter, courses, levelFilter])

  useLayoutEffect(() => {
    const board = boardRef.current
    if (!board) return

    const fitTitles = () => {
      if (board.clientWidth === 0) return
      const texts = [...board.querySelectorAll<HTMLElement>('.course-card-title-text')]
      if (!texts.length) return

      const roomFor = (node: HTMLElement) => {
        const title = node.parentElement
        if (!title) return 0
        const style = getComputedStyle(title)
        const padRight = Number.parseFloat(style.paddingRight) || 0
        const padLeft = Number.parseFloat(style.paddingLeft) || 0
        return title.clientWidth - padRight - padLeft
      }
      const overflows = () => texts.some((node) => node.getBoundingClientRect().width > roomFor(node) + 0.5)

      board.style.setProperty('--course-title-size', '14px')
      board.style.setProperty('--course-board-min', '100%')
      board.classList.remove('course-schedule-board-scroll')
      if (!overflows()) {
        board.dataset.titleFit = '14'
        return
      }

      const textAt14 = Math.max(...texts.map((node) => node.getBoundingClientRect().width))
      const room = Math.min(...texts.map(roomFor))
      if (!(textAt14 > 0) || !(room > 0)) return
      const fitted = Math.max(12, Math.floor(((room - 1) / textAt14) * 14 * 100) / 100)
      board.style.setProperty('--course-title-size', `${fitted}px`)

      let guard = 0
      while (overflows() && guard < 5) {
        const deficit = Math.max(...texts.map((node) => node.getBoundingClientRect().width - roomFor(node)))
        const track = board.querySelector<HTMLElement>('.course-schedule-track')
        const current = track?.getBoundingClientRect().width ?? board.clientWidth
        board.style.setProperty('--course-board-min', `${Math.ceil(current + deficit * 7 + 7)}px`)
        board.classList.add('course-schedule-board-scroll')
        guard += 1
      }
      board.dataset.titleFit = board.classList.contains('course-schedule-board-scroll') ? `${fitted}-scroll` : String(fitted)
    }

    fitTitles()
    const parent = board.parentElement
    const observer = new ResizeObserver(() => fitTitles())
    if (parent) observer.observe(parent)
    return () => observer.disconnect()
  }, [badgePreview, filteredCourses, language])

  function badgeFor(course: { slug: string; scheduleBadge?: ScheduleBadge }) {
    if (!badgePreview) return course.scheduleBadge
    return badgePreview[course.slug] ?? course.scheduleBadge
  }

  const filterButtons: Array<{ value: LevelFilter; label: string }> = [
    { value: 'all', label: '全部' },
    { value: 'beginner', label: '初階' },
    { value: 'advanced', label: '進階' },
    { value: 'elite', label: '菁英' },
  ]

  return (
    <div className="space-y-7">
      <div className="course-filter-deck kinetic-reveal grid gap-5 border-b border-black/10 pb-6 md:grid-cols-2 lg:rounded-2xl lg:border lg:bg-white lg:p-5 lg:shadow-sm">
        <div>
          <h3 className="mb-3 text-sm font-bold text-apple-gray-600">程度</h3>
          <div className="flex flex-wrap gap-2">
            {filterButtons.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setLevelFilter(filter.value)}
                aria-pressed={levelFilter === filter.value}
                className={`course-filter-pill min-h-11 rounded-full px-4 text-sm font-bold transition ${levelFilter === filter.value ? 'bg-black text-white lg:bg-[#0b2d3c]' : 'bg-apple-gray-100 text-apple-gray-700 hover:bg-apple-gray-200 lg:bg-white lg:ring-1 lg:ring-black/10 lg:hover:bg-[#eef3f5]'}`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-bold text-apple-gray-600">城市</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCityFilter('all')} aria-pressed={cityFilter === 'all'} className={`course-filter-pill min-h-11 rounded-full px-4 text-sm font-bold transition ${cityFilter === 'all' ? 'bg-black text-white lg:bg-[#0b2d3c]' : 'bg-apple-gray-100 text-apple-gray-700 hover:bg-apple-gray-200 lg:bg-white lg:ring-1 lg:ring-black/10 lg:hover:bg-[#eef3f5]'}`}>全部城市</button>
            {cities.map((city) => (
              <button key={city} type="button" onClick={() => setCityFilter(city)} aria-pressed={cityFilter === city} className={`course-filter-pill min-h-11 rounded-full px-4 text-sm font-bold transition ${cityFilter === city ? 'bg-black text-white lg:bg-[#0b2d3c]' : 'bg-apple-gray-100 text-apple-gray-700 hover:bg-apple-gray-200 lg:bg-white lg:ring-1 lg:ring-black/10 lg:hover:bg-[#eef3f5]'}`}>{localeText(displayCourseCityFilter(city))}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm">
        <p role="status" aria-live="polite" className="font-bold text-apple-gray-600">找到 {filteredCourses.length} 個班級</p>
        {levelFilter !== 'all' || cityFilter !== 'all' ? <button type="button" onClick={() => { setLevelFilter('all'); setCityFilter('all') }} className="min-h-11 rounded-lg px-3 font-bold text-apple-blue hover:bg-apple-gray-50">清除篩選</button> : null}
      </div>

      {badgePreview ? <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold leading-6 text-amber-950">{localeText(scheduleBadgePreviewNotice)}</p> : null}

      <div className="space-y-3 md:hidden">
        {weekdays.map((weekday) => {
          const weekdayCourses = filteredCourses.filter((course) => normalizeWeekday(course.weekday) === weekday)
          if (!weekdayCourses.length) return null

          return (
            <section key={weekday} className="overflow-x-auto rounded-lg border border-black/10 bg-white shadow-sm">
              <h3 className="bg-black px-4 py-3 text-sm font-black text-white">{weekdayText(weekday)}</h3>
              <div className="space-y-2 p-3">
                {weekdayCourses.map((course) => {
                  const cardTitle = localeText(courseTimetableName(course.name, course.timetableName))
                  const badge = badgeFor(course)
                  const hideArrow = badge?.position === 'top-right'
                  return (
                    <Link key={course.slug} href={coursePublicPath(course.slug)} style={badge?.position === 'bottom-right' || badge?.position === 'bottom-left' ? { paddingBottom: 48 } : undefined} className={`group relative block w-max min-w-full rounded-lg border p-4 transition active:scale-[0.99] ${getCourseTone(getCourseLevel(course.name))}`}>
                      {badge ? <CourseScheduleBadge badge={badge} size={44} /> : null}
                      {badge ? <span className="sr-only">{badge.type === 'new' ? 'NEW' : badge.text}</span> : null}
                      <div className="flex items-start justify-between gap-3">
                        <div className={badge?.position === 'top-right' ? 'pr-9' : badge?.position === 'top-left' ? 'pl-9' : ''}>
                          <p className="whitespace-nowrap text-base font-black leading-6">{cardTitle}</p>
                          <p className="mt-2 flex items-center gap-1.5 text-xs font-black opacity-75">
                            <Clock3 className="h-3.5 w-3.5 shrink-0" />
                            {localeText(displayCourseTime(course.classTime))}
                          </p>
                        </div>
                        {hideArrow ? null : <ArrowUpRight className="h-4 w-4 shrink-0 opacity-50" />}
                      </div>
                          <p className="mt-2 flex items-start gap-1.5 text-xs font-bold leading-5 opacity-70">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{localeText(displayCourseLocation(course.location))} · {localeText(course.meetingPoint)}</span>
                      </p>
                      {course.publicPricing ? <p className="mt-2 text-xs font-bold leading-5">{course.publicPricing.kind === 'ended' ? (language === 'en' ? 'No upcoming sessions' : '本期已無新課次') : (language === 'en' ? `${course.publicPricing.sessionCount} sessions left · new student est. ${course.publicPricing.amountText}` : `剩餘 ${course.publicPricing.sessionCount} 堂 · 新學員估算 ${course.publicPricing.amountText}`)}</p> : null}
                    </Link>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      <div ref={boardRef} className={`course-schedule-board kinetic-reveal hidden rounded-lg border border-black/10 bg-white shadow-sm ${filteredCourses.length ? 'md:block' : ''} lg:rounded-2xl`}>
        <div className="course-schedule-track">
          <div className="course-schedule-head grid grid-cols-7 border-b border-black/10 bg-black text-white lg:bg-[#0b2d3c]">
            {weekdays.map((weekday) => <div key={weekday} className="flex min-h-16 items-center justify-center border-r border-white/15 px-3 text-sm font-black last:border-r-0">{weekdayText(weekday)}</div>)}
          </div>

          <div className="grid grid-cols-7">
            {weekdays.map((weekday) => {
              const weekdayCourses = filteredCourses.filter((course) => normalizeWeekday(course.weekday) === weekday)
              return (
                <div key={weekday} className="course-day min-h-40 border-r border-black/10 bg-white px-0.5 py-2 last:border-r-0">
                  <div className="space-y-2">
                    {weekdayCourses.map((course) => {
                      const time = localeText(displayCourseTime(course.classTime))
                      const cardTitle = localeText(courseTimetableName(course.name, course.timetableName))
                      const badge = badgeFor(course)
                      const hideArrow = badge?.position === 'top-right'
                      const titleBadgeClass = badge?.position === 'top-right' ? 'has-badge-top-right' : badge?.position === 'top-left' ? 'has-badge-top-left' : ''
                      return (
                        <Link key={course.slug} href={coursePublicPath(course.slug)} style={badge?.position === 'bottom-right' || badge?.position === 'bottom-left' ? { paddingBottom: 36 } : undefined} className={`course-event-card group relative block rounded-lg border px-1.5 py-2.5 transition hover:-translate-y-0.5 hover:shadow-md ${getCourseTone(getCourseLevel(course.name))}`}>
                          {badge ? <CourseScheduleBadge badge={badge} size={34} /> : null}
                          {badge ? <span className="sr-only">{badge.type === 'new' ? 'NEW' : badge.text}</span> : null}
                          <p className={`course-card-title font-black leading-5 ${titleBadgeClass}`}><span className="course-card-title-text">{cardTitle}</span></p>
                          {hideArrow ? null : <ArrowUpRight className="pointer-events-none absolute right-1.5 top-2.5 h-3.5 w-3.5 opacity-45 transition group-hover:opacity-100" />}
                          {time ? (
                            <p className="mt-2 flex items-center gap-1 text-xs font-black opacity-75">
                              <Clock3 className="h-3.5 w-3.5 shrink-0" />
                              {time}
                            </p>
                          ) : null}
                          <p className="mt-2 flex items-start gap-1 text-xs font-bold leading-4 opacity-70">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{localeText(displayCourseLocation(course.location))} · {localeText(course.meetingPoint)}</span>
                          </p>
                          {course.publicPricing ? <p className="mt-2 text-xs font-bold leading-4">{course.publicPricing.kind === 'ended' ? (language === 'en' ? 'No upcoming sessions' : '本期已無新課次') : (language === 'en' ? `${course.publicPricing.sessionCount} left · est. ${course.publicPricing.amountText}` : `剩餘 ${course.publicPricing.sessionCount} 堂 · 估算 ${course.publicPricing.amountText}`)}</p> : null}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {filteredCourses.length === 0 ? (
        <div className="rounded-xl border border-black/10 bg-apple-gray-50 p-8 text-center"><h3 className="font-black text-apple-gray-900">暫無符合篩選條件的課程</h3><p className="mt-2 text-sm leading-6 text-apple-gray-600">試試其他城市或程度，或清除篩選查看所有班級。</p></div>
      ) : null}
    </div>
  )
}
