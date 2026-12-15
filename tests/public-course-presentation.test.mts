import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const { alignVisiblePeriod, formatPublicPricing, isRetiredSignupUrl, presentCourseOverrides, presentPublicContent, publicPricingSummary, publicSeasonalPayload } = await import('../lib/public-course-presentation.ts')
const { defaultSiteContent } = await import('../lib/site-content.ts')
const { COURSE_SLUG_REDIRECTS, coursePublicSlug, courseStorageSlug } = await import('../lib/public-course-slugs.ts')
const { normalizeCourseOverrides } = await import('../lib/site-content.ts')
const { productIsSoldOut, publicProductDescription } = await import('../lib/shop-products.ts')
const pricing = await import('../lib/course-pricing.ts')
type CourseBillingConfig = import('../lib/course-pricing.ts').CourseBillingConfig
void pricing

const sessions = (dates: string[]): CourseBillingConfig => ({
  scheduleReady: true,
  sessionDates: dates,
  returningFullPrice: 5850,
  newFullPrice: 6500,
  returningLateRate: 450,
  referredLateRate: 450,
  standardLateRate: 500,
  regularUntilSessionNumber: 1,
  priceLockHours: 24,
})

test('slug redirects keep the current class and do not send Xinzhuang traffic to Hsinchu', () => {
  assert.equal(coursePublicSlug('hsinchu-beginner-tuesday'), 'xinzhuang-beginner-thursday')
  assert.equal(coursePublicSlug('zhubei-night-run-monday-3'), 'hsinchu-mixed-training-tuesday')
  assert.equal(coursePublicSlug('hsinchu-beginner-tuesday-2'), 'hsinchu-beginner-tuesday-2')
  assert.equal(courseStorageSlug('xinzhuang-beginner-thursday'), 'hsinchu-beginner-tuesday')
  assert.equal(COURSE_SLUG_REDIRECTS['hsinchu-beginner-tuesday'], 'xinzhuang-beginner-thursday')
  assert.notEqual(coursePublicSlug('hsinchu-beginner-tuesday'), 'hsinchu-beginner-tuesday-2')
})

test('cancelled dates outside the real sessions are dropped and the last class day is not a cancelled date', () => {
  const thursday = ['2026-10-01', '2026-10-08', '2026-12-17', '2026-12-24']
  assert.equal(alignVisiblePeriod('10/1-12/24 (12/31停課一次)', thursday), '10/1-12/24')
  const saturday = ['2026-10-03', '2026-10-17', '2026-12-12', '2026-12-19']
  assert.equal(
    alignVisiblePeriod('10/3-12/26 (10/10、10/24、12/26停課三次)', saturday),
    '10/3-12/19 (10/10、10/24停課2次)',
  )
  const monday = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-11-02', '2026-12-28']
  assert.equal(alignVisiblePeriod('10/5 - 12/28 (10/26停課一次)', monday), '10/5-12/28 (10/26停課1次)')
  const mixed = ['2026-11-17', '2026-12-08', '2027-01-05']
  assert.equal(alignVisiblePeriod('11/17-1/5', mixed), '2026/11/17-2027/1/5')
})

test('beginner copy keeps the 5–10km line and drops 零基礎', () => {
  const presented = presentCourseOverrides({
    'hsinchu-beginner-tuesday': {
      name: '2026Q4週四新莊初階班',
      focus: '零基礎走跑入門、呼吸節奏與運動習慣建立',
      targetAudience: '已能完成 5-10KM 的跑步新手。',
      suitableFor: ['已能完成 5-10KM'],
      classTime: '19:27（1.5-2 小時）',
      signupUrl: 'https://forms.gle/example',
      templateSlug: 'hsinchu-beginner-tuesday',
    },
    'zhubei-night-run-monday-3': {
      name: '2026好運跑班X混合訓練',
      focus: '混合訓練',
      templateSlug: 'zhubei-night-run-monday',
      customCampaignLabel: 'S1 | 2026 RUNNING CAMP',
      classTime: '19:30（1.5-2 小時）',
    },
  }, {
    'hsinchu-beginner-tuesday': sessions(['2026-10-01', '2026-12-24']),
    'zhubei-night-run-monday-3': sessions(['2026-11-17', '2027-01-05']),
  }, {}, {}, new Date('2026-12-08T02:00:00+08:00'))

  const beginner = presented['hsinchu-beginner-tuesday']
  assert.match(beginner.focus || '', /初階／打底/)
  assert.doesNotMatch(beginner.focus || '', /零基礎/)
  assert.match(beginner.targetAudience || '', /5–10KM/)
  assert.equal(beginner.classTime, '19:27（1.5-2 小時）')
  assert.equal(beginner.templateSlug, 'xinzhuang-beginner-thursday')
  assert.equal(beginner.signupUrl, '/courses/xinzhuang-beginner-thursday/register')
  assert.equal(presented['zhubei-night-run-monday-3'].templateSlug, 'hsinchu-mixed-training-tuesday')
  assert.match(presented['zhubei-night-run-monday-3'].campaignLabel || '', /混合訓練/)
  assert.equal(presented['zhubei-night-run-monday-3'].slogan, '混合訓練是獨立課期，不跟第四季一般班級同一套招生節奏。')
  assert.equal(presented['zhubei-night-run-monday-3'].classTime, '19:30（1.5-2 小時）')
})

test('class coach display order is the saved coachKeys order and does not need another column', () => {
  const normalized = normalizeCourseOverrides({
    'taipei-pb-tuesday': {
      name: '星期二台北PB班',
      coachKeys: ['wu-pei-ci', 'chen-sheng-qi', 'lin-shang-ping'],
    },
  })
  assert.deepEqual(normalized['taipei-pb-tuesday'].coachKeys, ['wu-pei-ci', 'chen-sheng-qi', 'lin-shang-ping'])
})

test('logged-out pricing uses remaining December sessions without hiding the estimate', () => {
  const config = sessions(['2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24'])
  const summary = publicPricingSummary(config, new Date('2026-12-08T02:00:00+08:00'))
  assert.equal(summary?.kind, 'remaining')
  assert.equal(summary?.sessionCount, 3)
  assert.equal(summary?.amount, 1500)
  const pricingText = formatPublicPricing(summary!, 'zh-TW')
  assert.match(pricingText, /1,500/)
  assert.match(pricingText, /新學員估算/)
  assert.match(pricingText, /登入後/)
  assert.match(pricingText, /舊生或有推薦人時金額不同/)
  assert.doesNotMatch(pricingText, /不超過整期新學員費用/)
  assert.doesNotMatch(formatPublicPricing(summary!, 'en'), /not above the full new-student fee/)
})

test('public pages do not receive the unused seasonal banner', () => {
  const update = publicSeasonalPayload()
  const text = `${update.period}${update.title}${update.summary}${update.body}`
  assert.equal(update.active, false)
  assert.equal(text, '')
  assert.doesNotMatch(text, /第三季|夏日|耐熱|第四季/)
})

test('google form signup urls are retired and registration questions do not serialize undefined', () => {
  assert.equal(isRetiredSignupUrl('https://forms.gle/abc'), true)
  const normalized = normalizeCourseOverrides({
    'zhubei-night-run-monday': {
      name: '週一竹北',
      signupUrl: 'https://docs.google.com/forms/d/e/example/viewform',
      registrationQuestion: undefined,
    },
    'mixed': {
      name: '混合',
      registrationQuestion: { enabled: true, title: '您是如何得知這門課程？', options: ['學員'], required: true },
    },
  })
  assert.equal(normalized['zhubei-night-run-monday'].signupUrl, '/courses/zhubei-night-run-monday/register')
  assert.equal(Object.hasOwn(normalized['zhubei-night-run-monday'], 'registrationQuestion'), false)
  assert.equal(JSON.stringify(normalized).includes('$undefined'), false)
  assert.equal(normalized.mixed.registrationQuestion?.title, '您是如何得知這門課程？')
})

test('homepage activity heading uses the general activity copy unless an admin wrote their own', () => {
  const legacy = presentPublicContent({
    ...defaultSiteContent,
    home: {
      ...defaultSiteContent.home,
      activitiesLabel: '近期更新',
      activitiesTitle: '近期報名入口',
      activitiesDescription: '活動與團練資訊整理在這裡，方便你快速完成報名。',
    },
  }, {}, {}, {})
  assert.equal(legacy.home.activitiesLabel, '活動公告')
  assert.equal(legacy.home.activitiesTitle, '最新活動')
  assert.equal(legacy.home.activitiesDescription, '活動與公告整理在這裡，方便你先了解內容。')
  assert.doesNotMatch(`${legacy.home.activitiesTitle} ${legacy.home.activitiesDescription}`, /週末團練說明|週末免費團練/)

  const forced = presentPublicContent({
    ...defaultSiteContent,
    home: {
      ...defaultSiteContent.home,
      activitiesTitle: '週末團練說明',
      activitiesDescription: '週末免費團練的說明在這裡。付費課程請改看課表，不要把團練當成報名入口。',
    },
  }, {}, {}, {})
  assert.equal(forced.home.activitiesTitle, '最新活動')
  assert.equal(forced.home.activitiesDescription, '活動與公告整理在這裡，方便你先了解內容。')

  const custom = presentPublicContent({
    ...defaultSiteContent,
    home: {
      ...defaultSiteContent.home,
      activitiesLabel: '本週公告',
      activitiesTitle: '四月集合',
      activitiesDescription: '請先看活動頁再決定。',
    },
  }, {}, {}, {})
  assert.equal(custom.home.activitiesLabel, '本週公告')
  assert.equal(custom.home.activitiesTitle, '四月集合')
  assert.equal(custom.home.activitiesDescription, '請先看活動頁再決定。')
  assert.equal(custom.activities.find((activity) => activity.href === '/group-signup')?.href, '/group-signup')
})

test('shop sold-out state follows every size, and product copy follows the refund policy', () => {
  assert.equal(productIsSoldOut({ stockQuantity: 12, stockBySize: { S: 0, M: 0 }, sizes: ['S', 'M'], isPreorder: false }), true)
  assert.equal(productIsSoldOut({ stockQuantity: 0, stockBySize: null, sizes: ['S'], isPreorder: false }), true)
  assert.equal(productIsSoldOut({ stockQuantity: 0, stockBySize: { S: 2 }, sizes: ['S'], isPreorder: false }), false)
  assert.match(publicProductDescription('訂購後，如非產品嚴重瑕疵，不可退款、退貨與換貨。'), /未使用、完整包裝/)
  assert.doesNotMatch(publicProductDescription('訂購後，如非產品嚴重瑕疵，不可退款、退貨與換貨。'), /不可退款/)
})
