import {
  calculateCourseRegistrationQuote,
  formatTwd,
  getCoursePricingOptions,
  type CourseBillingConfig,
} from '@/lib/course-pricing'
import { coursePublicPath, coursePublicSlug } from '@/lib/public-course-slugs'
import { previousActivitiesDescription, publishedActivitiesDescription, publishedCourseFaqs } from '@/lib/published-site-copy'
import type { CourseOverride, HomeActivity, SiteContent } from '@/lib/site-content'

export type PublicPricingSummary = {
  kind: 'remaining' | 'ended'
  startDate: string
  endDate: string
  sessionCount: number
  amount: number
  amountText: string
  unitRate: number | null
  fullPrice: number
  timing: 'regular' | 'late'
}

export type PublicSeatSummary = {
  registeredCount: number
  capacity: number
  remaining: number
  minimum: number
  meetsMinimum: boolean
}

const BEGINNER_STORAGE_SLUGS = new Set([
  'hsinchu-beginner-tuesday',
  'hsinchu-beginner-tuesday-2',
  'zhunan-beginner-thursday',
])

const BEGINNER_FOCUS = '初階／打底：呼吸節奏、跑姿觀念與運動習慣建立'
const BEGINNER_ITEMS = ['初階／打底的動態熱身', '呼吸節奏與輕鬆跑', '跑姿觀念與運動習慣']
const BEGINNER_SLOGAN = '我們陪你把底打穩 — 以初階訓練穩定累積'
const BEGINNER_INTRO = [
  '以初階／打底建立穩定跑步習慣',
  '循序訓練，培養能持續的能力',
  '專業課表，依 5–10KM 的起點往上累積',
]

const RETIRED_SIGNUP = /forms\.gle|docs\.google\.com\/forms|google\.com\/forms/i

export function isRetiredSignupUrl(url: string) {
  return RETIRED_SIGNUP.test(url)
}

export function officialSignupUrl(slug: string) {
  return coursePublicPath(slug, '/register')
}

function monthDay(iso: string) {
  const [, month, day] = iso.split('-')
  return `${Number(month)}/${Number(day)}`
}

function mentionedCancelDates(period: string, sessions: string[]) {
  const wrapped = period.match(/[（(]([^）)]*)停課/u)
  if (!wrapped || sessions.length === 0) return []
  const first = sessions[0]
  const last = sessions[sessions.length - 1]
  const years = [...new Set(sessions.map((date) => date.slice(0, 4)))]
  const found: string[] = []
  for (const match of wrapped[1].matchAll(/(\d{1,2})\/(\d{1,2})/gu)) {
    const month = String(Number(match[1])).padStart(2, '0')
    const day = String(Number(match[2])).padStart(2, '0')
    const candidates = years.map((year) => `${year}-${month}-${day}`)
    const inside = candidates.find((date) => date > first && date < last && !sessions.includes(date))
    if (inside) found.push(inside)
  }
  return [...new Set(found)].sort()
}

/** Align the visible period with real session dates. Clock times are not involved. */
export function alignVisiblePeriod(period: string, sessionDates: string[]) {
  const sessions = [...sessionDates].filter(Boolean).sort()
  if (sessions.length === 0) return period
  const first = sessions[0]
  const last = sessions[sessions.length - 1]
  const sameYear = first.slice(0, 4) === last.slice(0, 4)
  const span = sameYear
    ? `${monthDay(first)}-${monthDay(last)}`
    : `${first.slice(0, 4)}/${monthDay(first)}-${last.slice(0, 4)}/${monthDay(last)}`
  const cancels = mentionedCancelDates(period, sessions)
  if (cancels.length === 0) return span
  return `${span} (${cancels.map(monthDay).join('、')}停課${cancels.length}次)`
}

export function publicPricingSummary(config: CourseBillingConfig | undefined, now = new Date()): PublicPricingSummary | null {
  if (!config?.scheduleReady || config.sessionDates.length === 0) return null
  let options
  try {
    options = getCoursePricingOptions(config, now)
  } catch {
    return null
  }
  const next = options.availableStartSessions[0]
  if (!next) {
    return {
      kind: 'ended',
      startDate: '',
      endDate: config.sessionDates[config.sessionDates.length - 1] ?? '',
      sessionCount: 0,
      amount: 0,
      amountText: '',
      unitRate: null,
      fullPrice: config.newFullPrice,
      timing: 'late',
    }
  }
  const quote = calculateCourseRegistrationQuote({
    config,
    isReturning: false,
    referrerProvided: false,
    referrerVerified: false,
    billingStartSessionDate: next.date,
    now,
  })
  const charged = quote.chargedSessionDates
  return {
    kind: 'remaining',
    startDate: charged[0] ?? next.date,
    endDate: charged[charged.length - 1] ?? next.date,
    sessionCount: quote.chargedSessionCount,
    amount: quote.amount,
    amountText: quote.amountText,
    unitRate: quote.unitRate,
    fullPrice: quote.fullPriceCap,
    timing: quote.enrollmentTiming,
  }
}

function replaceSeasonalWording(value: string, sessions: string[]) {
  const last = sessions[sessions.length - 1] ?? ''
  const month = Number(last.slice(5, 7))
  if (!last || month < 10) return value
  return value
    .replaceAll('下半年已有目標賽事，需規律訓練', '本季想維持規律訓練')
    .replaceAll('下半年有賽事目標', '本季想維持規律訓練')
    .replaceAll('下半年已有目標賽事', '本季想維持規律訓練')
}

function paidClassWording(value: string) {
  return value.replaceAll('夜間團練', '夜間課程').replaceAll('晨間團練', '晨間課程')
}

function presentOneCourse(
  slug: string,
  override: CourseOverride,
  billing: CourseBillingConfig | undefined,
  capacity: number | undefined,
  registeredCount: number | undefined,
  now: Date,
): CourseOverride {
  const sessions = billing?.sessionDates ?? []
  const next: CourseOverride = { ...override }
  if (slug === 'hsinchu-beginner-tuesday') next.templateSlug = 'xinzhuang-beginner-thursday'
  if (slug === 'zhubei-night-run-monday-3') next.templateSlug = 'hsinchu-mixed-training-tuesday'
  if (slug === 'hsinchu-beginner-tuesday-2') next.templateSlug = 'hsinchu-beginner-tuesday'

  next.signupUrl = officialSignupUrl(slug)
  next.period = alignVisiblePeriod(override.period || '', sessions)
  next.focus = paidClassWording(override.focus || '')
  next.targetAudience = replaceSeasonalWording(override.targetAudience || '', sessions)
  next.suitableFor = (override.suitableFor ?? []).map((item) => replaceSeasonalWording(item, sessions))

  if (BEGINNER_STORAGE_SLUGS.has(slug)) {
    const focus = next.focus || ''
    if (/零基礎|走跑入門/.test(focus) || slug !== 'zhunan-beginner-thursday') {
      next.focus = BEGINNER_FOCUS
    }
    next.slogan = BEGINNER_SLOGAN
    next.trainingItems = BEGINNER_ITEMS
    next.benefits = [...BEGINNER_INTRO, '不定期免費週末團練（與付費課程分開）']
    next.targetAudience = '想建立跑步習慣、循序漸進避免受傷，並已能完成 5–10KM 的初階跑者。這是初階／打底，不是零基礎入門。'
    next.suitableFor = ['跑步新手，想建立習慣', '希望循序漸進，避免受傷', '已能完成 5–10KM']
  }

  if (slug === 'taipei-night-run-wednesday') {
    next.targetAudience = '已能完成 5KM、想把跑步練成穩定習慣，並逐步提升路跑成績的跑者。'
    next.suitableFor = ['已能完成 5KM，想培養穩定習慣', '希望在教練安排下慢慢提升路跑成績']
  }

  if (slug === 'zhubei-night-run-monday-3') {
    next.customCampaignLabel = '混合訓練｜2026/11–2027/1'
    next.campaignLabel = next.customCampaignLabel
    next.slogan = '混合訓練是獨立課期，不跟第四季一般班級同一套招生節奏。'
    next.enrollmentNote = '混合訓練使用自己的報名問題與課期，請勿把它當成週一竹北夜跑班。'
  }

  if (slug === 'taipei-morning-run-saturday') {
    next.focus = paidClassWording(next.focus || '晨間課程、長距離基礎與賽事準備')
    next.meetingPointNote = '上課地點寫的是台大田徑場與板橋第一運動場。網站沒有每週場地輪替表，當週集合點請以班級 LINE 公告為準。'
    if (typeof capacity === 'number' && typeof registeredCount === 'number') {
      const minimum = 5
      next.publicSeats = {
        registeredCount,
        capacity,
        remaining: Math.max(0, capacity - registeredCount),
        minimum,
        meetsMinimum: registeredCount >= minimum,
      }
    }
  }

  const pricing = publicPricingSummary(billing, now)
  if (pricing) {
    next.publicPricing = pricing
    next.feeNote = formatPublicPricing(pricing)
  } else if (isRetiredSignupUrl(override.feeNote || '') || /Instagram 諮詢/.test(override.feeNote || '')) {
    next.feeNote = '費用依剩餘課次計算。課程頁會先顯示新學員估算，登入報名頁後確認你的實際金額。'
  }

  return next
}

export function presentCourseOverrides(
  overrides: Record<string, CourseOverride>,
  billing: Record<string, CourseBillingConfig>,
  capacities: Record<string, number>,
  seatCounts: Record<string, number>,
  now = new Date(),
) {
  return Object.fromEntries(Object.entries(overrides).map(([slug, override]) => [
    slug,
    presentOneCourse(slug, override, billing[slug], capacities[slug], seatCounts[slug], now),
  ]))
}

/** Homepage does not render a seasonal banner. Keep the CMS record in admin APIs, but do not ship it to public pages. */
export function publicSeasonalPayload(): SiteContent['seasonalUpdate'] {
  return { active: false, period: '', title: '', summary: '', body: '', href: '', linkLabel: '' }
}

export function presentActivities(activities: HomeActivity[]): HomeActivity[] {
  return activities.map((activity) => {
    const isGroup = activity.href === '/group-signup' || /團練|团练/.test(activity.title)
    if (!isGroup) return activity
    return {
      ...activity,
      title: activity.title || '好運跑班 X 週末團練',
      action: '團練說明',
      href: '/group-signup',
    }
  })
}

function presentHome(home: SiteContent['home']): SiteContent['home'] {
  const replaceCard = (title: string, description: string) => {
    if (title === '台灣多地團練') return { title: '台灣多地課程', description: description.replace('團練', '課程') }
    if (title === '現場動作與配速指導' && description.includes('團練現場')) {
      return { title, description: '教練在課堂上觀察跑姿、節奏與完成狀況，提供當下建議。付費班級與週末免費團練是兩件事。' }
    }
    return { title, description }
  }
  const legacyGroupTitle = home.activitiesTitle === '近期報名入口' || home.activitiesTitle === '週末團練說明'
  const legacyGroupDescription = home.activitiesDescription.includes('快速完成報名')
    || home.activitiesDescription.includes('週末免費團練的說明')
    || home.activitiesDescription === previousActivitiesDescription
  return {
    ...home,
    activitiesLabel: home.activitiesLabel === '近期更新' ? '活動公告' : home.activitiesLabel,
    activitiesTitle: legacyGroupTitle ? '最新活動' : home.activitiesTitle,
    activitiesDescription: legacyGroupDescription
      ? publishedActivitiesDescription
      : home.activitiesDescription,
    features: home.features.map((feature) => replaceCard(feature.title, feature.description)),
  }
}

const COURSE_OVERVIEW_INSTAGRAM_CLAUSES: Array<[string, string]> = [
  ['如果對報名有任何問題，歡迎諮詢好運官方Instagram。', ''],
  ['如果對報名有任何問題，歡迎諮詢好運官方 Instagram。', ''],
  ['歡迎諮詢好運官方Instagram，', ''],
  ['歡迎諮詢好運官方 Instagram，', ''],
  ['有問題再問 Instagram，', ''],
  ['有問題再問 Instagram。', ''],
  ['，不確定時可透過 Instagram 諮詢。', '。'],
  ['；若不確定，可透過 Instagram 詢問。', '。'],
  ['；想先了解費用，也歡迎諮詢好運官方 Instagram。', '。'],
  ['，請先透過 Instagram 詢問。', '。'],
  ['，請先透過 Instagram 諮詢。', '。'],
  ['請先透過 Instagram 詢問。', ''],
  ['請先透過 Instagram 諮詢。', ''],
]

function stripCourseOverviewInstagram(description: string) {
  const withoutInstagram = COURSE_OVERVIEW_INSTAGRAM_CLAUSES.reduce(
    (text, [clause, replacement]) => text.replaceAll(clause, replacement),
    description,
  )
  return withoutInstagram.replace(/[ \t]{2,}/g, ' ').replace(/。{2,}/g, '。').trim()
}

function presentCoursesPage(page: SiteContent['coursesPage']): SiteContent['coursesPage'] {
  const signupDescription = '在課程頁先看剩餘課次與費用估算，再點「登入後確認費用並報名」。不必改走表單或私訊才算報名。'
  return {
    ...page,
    // The approved FAQ copy is rendered from code so publishing this branch does not write site_content.
    faqs: publishedCourseFaqs,
    guideSteps: page.guideSteps.map((step) => ({
      ...step,
      description: stripCourseOverviewInstagram(step.title.includes('報名') ? signupDescription : step.description),
    })),
  }
}

export function presentPublicContent(
  content: SiteContent,
  billing: Record<string, CourseBillingConfig>,
  capacities: Record<string, number>,
  seatCounts: Record<string, number>,
  now = new Date(),
): SiteContent {
  return {
    ...content,
    seasonalUpdate: publicSeasonalPayload(),
    activities: presentActivities(content.activities),
    home: presentHome(content.home),
    coursesPage: presentCoursesPage(content.coursesPage),
    courseOverrides: presentCourseOverrides(content.courseOverrides, billing, capacities, seatCounts, now),
  }
}

export function courseHasPublicSlug(slug: string) {
  return coursePublicSlug(slug) !== slug
}

export function formatPublicPricing(summary: PublicPricingSummary, language: 'zh-TW' | 'zh-CN' | 'en' = 'zh-TW') {
  if (summary.kind === 'ended') {
    return language === 'en'
      ? 'This season has no upcoming sessions, so the site is not taking a new registration from today. Ask on Instagram about joining mid-season or next season. Next season is not announced on this site.'
      : '本期已沒有尚未開始的課次，網站不再開放從今天起的新報名。若要詢問插班或下一季，請透過 Instagram；下一季課表尚未在本站公告。'
  }
  const range = summary.startDate === summary.endDate
    ? monthDay(summary.startDate)
    : `${monthDay(summary.startDate)}–${monthDay(summary.endDate)}`
  if (language === 'en') {
    const rate = summary.unitRate ? ` (${formatTwd(summary.unitRate)} per session)` : ''
    return `This season is already underway. Counted from today, ${summary.sessionCount} session${summary.sessionCount === 1 ? '' : 's'} remain (${range}). A new student is estimated at ${summary.amountText}${rate}. Returning students and referrals can differ. Sign in on the registration page for your exact fee.`
  }
  const rate = summary.unitRate ? `（每堂 ${formatTwd(summary.unitRate)}）` : ''
  return `本期進行中。以今天計算，${range} 還有 ${summary.sessionCount} 堂。新學員估算 ${summary.amountText}${rate}。舊生或有推薦人時金額不同，登入後才是你的實際費用。`
}

export function formatPublicSeats(seats: PublicSeatSummary, language: 'zh-TW' | 'zh-CN' | 'en' = 'zh-TW') {
  if (language === 'en') {
    return `Currently ${seats.registeredCount} enrolled, ${seats.remaining} places left out of ${seats.capacity}. The published minimum is ${seats.minimum}. ${seats.meetsMinimum ? 'That minimum has been met.' : 'That minimum has not been met. The class is still listed as open.'}`
  }
  return `目前已報名 ${seats.registeredCount} 人，名額 ${seats.capacity} 人、剩餘 ${seats.remaining} 人。開班門檻是 ${seats.minimum} 人，${seats.meetsMinimum ? '已達到。' : '尚未達到。課程頁仍顯示可報名，沒有另外宣布停班。'}`
}
