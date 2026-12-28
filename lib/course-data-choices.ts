import { buildWeeklySessionDates } from '@/lib/course-pricing'

export type MonthDay = { month: number; day: number }
export type SessionDayMark = 'closed' | 'open'
export type SessionDayUpdate = { period: string; sessionDates: string[] }

/**
 * Distinct course_data.classTime values stored on course seasons.
 * Archived rows keep a bare clock time; later seasons append the duration.
 */
export const storedClassTimes = [
  '05:37',
  '05:37（1.5-2 小時）',
  '06:37',
  '06:37（1.5-2 小時）',
  '19:07（1.5-2 小時）',
  '19:27（1.5-2 小時）',
  '19:30（1.5-2 小時）',
] as const

/**
 * Distinct course_data.meetingPoint values stored on course seasons.
 * Do not add a place that has not been saved on a class.
 */
export const storedMeetingPoints = [
  '第一運動場',
  '第二運動場',
  '大同高中田徑場',
  '大安區田徑場',
  '台大田徑場',
  '台大田徑場、板橋第一運動場',
  '竹市體育場',
  '竹縣第一運動場',
  '福和運動公園',
  '照南國民小學',
  '新莊體育場',
] as const

const closureCounts = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六']

export function courseClosureStatusNote() {
  return '取消和停課在現有課程資料裡是同一種狀態。點哪一個，都會把這一天從收費課次拿掉，並在課程週期寫成停課。'
}

export function closureCountWord(count: number) {
  if (count <= 0) return ''
  if (count <= 10) return `${closureCounts[count]}次`
  return `${count}次`
}

export function periodSpanText(period: string) {
  return period.replace(/\s*[（(][^）)]*停課[^）)]*[）)]/gu, ' ').replace(/\s+/g, ' ').trim()
}

export function parseClosureMonthDays(period: string): MonthDay[] {
  const found: MonthDay[] = []
  for (const note of period.matchAll(/[（(]([^）)]*)停課/gu)) {
    for (const match of note[1].matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})/gu)) {
      const month = Number(match[1])
      const day = Number(match[2])
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) found.push({ month, day })
    }
  }
  return dedupeMonthDays(found)
}

export function formatPeriodWithClosures(span: string, closures: readonly MonthDay[]) {
  const clean = span.trim()
  const unique = dedupeMonthDays(closures).sort((a, b) => closureOrder(a, clean) - closureOrder(b, clean))
  if (unique.length === 0) return clean
  const dates = unique.map((item) => `${item.month}/${item.day}`).join('、')
  return `${clean} (${dates}停課${closureCountWord(unique.length)})`.trim()
}

export type CoursePeriodDates = { startDate: string; endDate: string }

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

/** Month/day pickers follow the same year rule as weekly session rebuild. */
export function coursePeriodDates(period: string, seasonCode: string): CoursePeriodDates {
  const span = periodSpanText(period)
  const explicit = span.match(/(\d{4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*[-–—~～]+\s*(\d{4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/)
  if (explicit) {
    return {
      startDate: calendarIso(Number(explicit[1]), Number(explicit[2]), Number(explicit[3])),
      endDate: calendarIso(Number(explicit[4]), Number(explicit[5]), Number(explicit[6])),
    }
  }
  const matches = [...span.matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})/g)]
  if (matches.length < 2) return { startDate: '', endDate: '' }
  const year = seasonYear(seasonCode)
  const startMonth = Number(matches[0][1])
  const startDay = Number(matches[0][2])
  const endMonth = Number(matches[1][1])
  const endDay = Number(matches[1][2])
  const endYear = endMonth < startMonth ? year + 1 : year
  return {
    startDate: calendarIso(year, startMonth, startDay),
    endDate: calendarIso(endYear, endMonth, endDay),
  }
}

/**
 * Write M/D - M/D so weekly rebuild still reads the first two dates.
 * Closure notes already stored on the period stay attached.
 */
export function periodWithSelectedDates(period: string, startDate: string, endDate: string) {
  if (!isoDatePattern.test(startDate) || !isoDatePattern.test(endDate)) return period
  const span = `${formatMonthDay(startDate)} - ${formatMonthDay(endDate)}`
  const notes = [...period.matchAll(/[（(][^）)]*停課[^）)]*[）)]/gu)].map((match) => match[0])
  return notes.length ? `${span} ${notes.join(' ')}` : span
}

export function markCourseSessionDay(input: {
  date: string
  period: string
  sessionDates: readonly string[]
  mark: SessionDayMark
}): SessionDayUpdate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { period: input.period, sessionDates: [...input.sessionDates].sort() }
  }
  const month = Number(input.date.slice(5, 7))
  const day = Number(input.date.slice(8, 10))
  const span = periodSpanText(input.period)
  const closures = parseClosureMonthDays(input.period).filter((item) => item.month !== month || item.day !== day)
  const sessionDates = input.sessionDates.filter((date) => date !== input.date)
  if (input.mark === 'closed') {
    return {
      period: formatPeriodWithClosures(span, [...closures, { month, day }]),
      sessionDates,
    }
  }
  return {
    period: formatPeriodWithClosures(span, closures),
    sessionDates: [...sessionDates, input.date].sort(),
  }
}

export function coursePeriodDayChoices(period: string, seasonCode: string, sessionDates: readonly string[]) {
  const weekly = buildWeeklySessionDates(period, seasonCode)
  const noted = parseClosureMonthDays(period)
    .map((item) => resolveClosureDate(item, period, seasonCode))
    .filter((date): date is string => Boolean(date))
  return [...new Set([...weekly, ...sessionDates, ...noted])].sort()
}

export function sessionDayMark(date: string, sessionDates: readonly string[]): SessionDayMark {
  return sessionDates.includes(date) ? 'open' : 'closed'
}

export function formatMonthDay(iso: string) {
  const [, month, day] = iso.split('-')
  return `${Number(month)}/${Number(day)}`
}

export function weekdayLabel(iso: string) {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay()
  return `週${weekdayLabels[day] ?? ''}`
}

export function groupDatesByMonth(dates: readonly string[]) {
  const groups: Array<{ key: string; label: string; dates: string[] }> = []
  for (const date of dates) {
    const [year, month] = date.split('-')
    const key = `${year}-${month}`
    const label = `${year}年${Number(month)}月`
    const last = groups[groups.length - 1]
    if (last?.key === key) last.dates.push(date)
    else groups.push({ key, label, dates: [date] })
  }
  return groups
}

export function splitClassTime(value: string) {
  const match = /^(\d{2}:\d{2})\s*(.*)$/.exec(value.trim())
  if (!match) return { time: value.trim(), note: '' }
  return {
    time: match[1],
    note: match[2].replace(/^[（(]\s*/, '').replace(/\s*[）)]$/, ''),
  }
}

const clockPattern = /([01]?\d|2[0-3])[:：]([0-5]\d)/
const rangePattern = /([01]?\d|2[0-3])[:：]([0-5]\d)\s*[-–—－~～至到]\s*([01]?\d|2[0-3])[:：]([0-5]\d)/

function padClock(hour: number, minute: number) {
  const safeHour = Math.min(23, Math.max(0, Math.trunc(hour)))
  const safeMinute = Math.min(59, Math.max(0, Math.trunc(minute)))
  return `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`
}

function clockToMinutes(clock: string) {
  const [hour, minute] = clock.split(':').map(Number)
  return hour * 60 + minute
}

function minutesToClock(total: number) {
  const wrapped = ((total % (24 * 60)) + 24 * 60) % (24 * 60)
  return padClock(Math.floor(wrapped / 60), wrapped % 60)
}

/** Published length already used when a class stores 1.5-2 小時: the longer end. */
export function storedClassDurationMinutes(value: string) {
  const range = value.match(/(\d+(?:\.\d+)?)\s*[-–—－~～至到]\s*(\d+(?:\.\d+)?)\s*(?:小時|小时)/u)
  const single = value.match(/(\d+(?:\.\d+)?)\s*(?:小時|小时)/u)
  const hours = Number(range?.[2] ?? single?.[1])
  if (Number.isFinite(hours) && hours > 0) return Math.round(hours * 60)
  return 120
}

export function parseClassTimeRange(value: string) {
  const ranged = rangePattern.exec(value)
  if (ranged) {
    return {
      start: padClock(Number(ranged[1]), Number(ranged[2])),
      end: padClock(Number(ranged[3]), Number(ranged[4])),
      storedRange: true,
    }
  }
  const startMatch = clockPattern.exec(value)
  const start = startMatch ? padClock(Number(startMatch[1]), Number(startMatch[2])) : '19:00'
  return {
    start,
    end: minutesToClock(clockToMinutes(start) + storedClassDurationMinutes(value)),
    storedRange: false,
  }
}

export function formatClassTimeRange(start: string, end: string) {
  return `${start}-${end}`
}

export function shiftClassTimeRange(value: string, next: { startHour?: number; startMinute?: number; endHour?: number; endMinute?: number }) {
  const current = parseClassTimeRange(value)
  const start = padClock(next.startHour ?? Number(current.start.slice(0, 2)), next.startMinute ?? Number(current.start.slice(3, 5)))
  let end = padClock(next.endHour ?? Number(current.end.slice(0, 2)), next.endMinute ?? Number(current.end.slice(3, 5)))
  if (next.startHour !== undefined || next.startMinute !== undefined) {
    const delta = clockToMinutes(start) - clockToMinutes(current.start)
    end = minutesToClock(clockToMinutes(current.end) + delta)
  }
  if (clockToMinutes(end) <= clockToMinutes(start)) {
    end = minutesToClock(clockToMinutes(start) + 30)
  }
  return formatClassTimeRange(start, end)
}

/** Keep any stored duration note when the admin only changes the clock. */
export function replaceClassTimeClock(value: string, hour: number, minute: number) {
  const safeHour = Math.min(23, Math.max(0, Math.trunc(hour)))
  const safeMinute = Math.min(59, Math.max(0, Math.trunc(minute)))
  const clock = `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`
  const trimmed = value.trim()
  if (!trimmed) return clock
  if (/^(?:[01]?\d|2[0-3]):[0-5]\d/.test(trimmed)) {
    return trimmed.replace(/^(?:[01]?\d|2[0-3]):[0-5]\d/, clock)
  }
  return `${clock}${trimmed.startsWith('（') || trimmed.startsWith('(') ? '' : ' '}${trimmed}`
}

export function collectStoredCourseText(values: Iterable<string | null | undefined>, mode: 'text' | 'time' = 'text') {
  const unique = new Set<string>()
  for (const value of values) {
    const text = value?.trim()
    if (!text) continue
    if (mode === 'time' && !/(?:[01]\d|2[0-3]):[0-5]\d/.test(text)) continue
    unique.add(text)
  }
  const items = [...unique]
  if (mode === 'time') {
    return items.sort((left, right) => clockMinutes(left) - clockMinutes(right) || left.localeCompare(right, 'zh-Hant'))
  }
  return items.sort((left, right) => left.localeCompare(right, 'zh-Hant'))
}

function dedupeMonthDays(closures: readonly MonthDay[]) {
  const seen = new Set<string>()
  const unique: MonthDay[] = []
  for (const item of closures) {
    const key = `${item.month}/${item.day}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(item)
  }
  return unique
}

function closureOrder(item: MonthDay, span: string) {
  const startMonth = Number(span.match(/(\d{1,2})\s*\//)?.[1] ?? item.month)
  const shifted = item.month < startMonth ? item.month + 12 : item.month
  return shifted * 32 + item.day
}

function resolveClosureDate(item: MonthDay, period: string, seasonCode: string) {
  const year = Number(/^([0-9]{4})/.exec(seasonCode)?.[1] ?? new Date().getFullYear())
  const startMonth = Number(periodSpanText(period).match(/(\d{1,2})\s*\//)?.[1] ?? item.month)
  const resolvedYear = item.month < startMonth ? year + 1 : year
  const iso = `${resolvedYear}-${String(item.month).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`
  return new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null
}

function clockMinutes(value: string) {
  const match = /([01]\d|2[0-3]):([0-5]\d)/.exec(value)
  if (!match) return 24 * 60
  return Number(match[1]) * 60 + Number(match[2])
}

function seasonYear(seasonCode: string) {
  return Number(/^([0-9]{4})/.exec(seasonCode)?.[1] ?? new Date().getFullYear())
}

function calendarIso(year: number, month: number, day: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return ''
  if (!Number.isInteger(month) || month < 1 || month > 12) return ''
  if (!Number.isInteger(day) || day < 1 || day > 31) return ''
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : ''
}
