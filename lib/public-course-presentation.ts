import {
  calculateCourseRegistrationQuote,
  formatTwd,
  getCoursePricingOptions,
  type CourseBillingConfig,
} from '@/lib/course-pricing'
import { coursePublicPath, coursePublicSlug } from '@/lib/public-course-slugs'
import { previousActivitiesDescription, publishedActivitiesDescription, publishedCourseFaqs } from '@/lib/published-site-copy'
import type { CourseOverride, HomeActivity, SiteContent } from '@/lib/site-content'
import { displayTaipeiSpellingDeep } from '@/lib/taipei-display'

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

const RETIRED_SIGNUP = /forms\.gle|docs\.google\.com\/forms|google\.com\/forms/i

export function isRetiredSignupUrl(url: string) {
  return RETIRED_SIGNUP.test(url)
}

export function officialSignupUrl(slug: string, seasonCode = '') {
  return coursePublicPath(slug, '/register', seasonCode)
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

function loosePeriod(value: string) {
  const counts: Record<string, string> = { 一: '1', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9', 十: '10' }
  return value
    .replace(/\s+/gu, '')
    .replace(/[（(]/gu, '(')
    .replace(/[）)]/gu, ')')
    .replace(/停課([一二三四五六七八九十]|\d+)次/gu, (_match, count: string) => `停課${counts[count] ?? count}次`)
}

/**
 * Keep the saved period when it already names the same days.
 * A period that mentions a closure outside the real sessions is replaced.
 */
export function publicCoursePeriod(period: string, sessionDates: string[]) {
  const aligned = alignVisiblePeriod(period, sessionDates)
  const saved = period.trim()
  if (!saved) return aligned
  return loosePeriod(saved) === loosePeriod(aligned) ? saved : aligned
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

function presentOneCourse(
  slug: string,
  override: CourseOverride,
  billing: CourseBillingConfig | undefined,
  capacity: number | undefined,
  registeredCount: number | undefined,
  now: Date,
  seasonCode = '',
): CourseOverride {
  const sessions = billing?.sessionDates ?? []
  const next: CourseOverride = { ...override }
  if (slug === 'hsinchu-beginner-tuesday') next.templateSlug = 'xinzhuang-beginner-thursday'
  if (slug === 'zhubei-night-run-monday-3') next.templateSlug = 'hsinchu-mixed-training-tuesday'
  if (slug === 'hsinchu-beginner-tuesday-2') next.templateSlug = 'hsinchu-beginner-tuesday'

  next.signupUrl = officialSignupUrl(slug, seasonCode)
  next.period = publicCoursePeriod(override.period || '', sessions)

  if (slug === 'taipei-morning-run-saturday') {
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
  seasonCode = '',
) {
  return Object.fromEntries(Object.entries(overrides).map(([slug, override]) => [
    slug,
    presentOneCourse(slug, override, billing[slug], capacities[slug], seatCounts[slug], now, seasonCode),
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

function presentCoursesPage(page: SiteContent['coursesPage']): SiteContent['coursesPage'] {
  return {
    ...page,
    // The approved FAQ copy is rendered from code so publishing this branch does not write site_content.
    faqs: publishedCourseFaqs,
    guideSteps: page.guideSteps.map((step, index) => {
      if (index === 0 || step.title === '查看本期課表') {
        return { ...step, description: '先依照星期、地區與上課時間，找到能穩定參加的班級。' }
      }
      if (index === 2 || index === 3 || step.title === '填寫專屬報名表' || step.title === '完成匯款與核對') {
        return { ...step, description: '' }
      }
      return step
    }),
  }
}

export function presentPublicContent(
  content: SiteContent,
  billing: Record<string, CourseBillingConfig>,
  capacities: Record<string, number>,
  seatCounts: Record<string, number>,
  now = new Date(),
): SiteContent {
  return displayTaipeiSpellingDeep({
    ...content,
    seasonalUpdate: publicSeasonalPayload(),
    activities: presentActivities(content.activities),
    home: presentHome(content.home),
    coursesPage: presentCoursesPage(content.coursesPage),
    courseOverrides: presentCourseOverrides(content.courseOverrides, billing, capacities, seatCounts, now),
  })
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

export function formatLateJoinPricing(summary: PublicPricingSummary, language: 'zh-TW' | 'zh-CN' | 'en' = 'zh-TW') {
  if (summary.kind === 'ended') {
    return language === 'en'
      ? 'This class has no upcoming sessions, so late join is closed.'
      : '本班已上完最後一堂，不再開放第四季插班。'
  }
  const range = summary.startDate === summary.endDate
    ? monthDay(summary.startDate)
    : `${monthDay(summary.startDate)}–${monthDay(summary.endDate)}`
  if (language === 'en') {
    const rate = summary.unitRate ? ` (${formatTwd(summary.unitRate)} per session)` : ''
    return `Late join for the previous season. Counted from today, ${summary.sessionCount} session${summary.sessionCount === 1 ? '' : 's'} remain (${range}). A new student is estimated at ${summary.amountText}${rate}. Returning students and referrals can differ. Sign in on the registration page for your exact fee.`
  }
  const rate = summary.unitRate ? `（每堂 ${formatTwd(summary.unitRate)}）` : ''
  return `第四季插班。以今天計算，${range} 還有 ${summary.sessionCount} 堂。新學員估算 ${summary.amountText}${rate}。舊生或有推薦人時金額不同，登入後才是你的實際費用。`
}

export function formatPublicSeats(seats: PublicSeatSummary, language: 'zh-TW' | 'zh-CN' | 'en' = 'zh-TW') {
  if (language === 'en') {
    return `Currently ${seats.registeredCount} enrolled, ${seats.remaining} places left out of ${seats.capacity}. The published minimum is ${seats.minimum}. ${seats.meetsMinimum ? 'That minimum has been met.' : 'That minimum has not been met. The class is still listed as open.'}`
  }
  return `目前已報名 ${seats.registeredCount} 人，名額 ${seats.capacity} 人、剩餘 ${seats.remaining} 人。開班門檻是 ${seats.minimum} 人，${seats.meetsMinimum ? '已達到。' : '尚未達到。課程頁仍顯示可報名，沒有另外宣布停班。'}`
}
