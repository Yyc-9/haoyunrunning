import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const { alignVisiblePeriod, formatPublicPricing, isRetiredSignupUrl, presentCourseOverrides, presentPublicContent, publicCoursePeriod, publicPricingSummary, publicSeasonalPayload } = await import('../lib/public-course-presentation.ts')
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
  assert.equal(publicCoursePeriod('1/7 - 3/25 (2/4停課一次)', ['2027-01-07', '2027-01-14', '2027-02-11', '2027-03-25']), '1/7 - 3/25 (2/4停課一次)')
  assert.equal(publicCoursePeriod('10/1-12/24 (12/31停課一次)', thursday), '10/1-12/24')
})

test('public class copy keeps the saved admin text, including class time', () => {
  const presented = presentCourseOverrides({
    'hsinchu-beginner-tuesday': {
      name: '2027Q1週四新莊初階班',
      focus: '零基礎走跑入門、呼吸節奏與運動習慣建立',
      targetAudience: '想建立跑步習慣、循序漸進避免受傷，並已能完成 5-10KM 的跑步新手。',
      slogan: '與你一同跨出起點，扎實累積，跑向本季的目標',
      trainingItems: ['穩健起步，讓跑步融入日常', '扎根訓練，建立穩定的跑步基礎', '專業課表，帶你安心起步'],
      classTime: '19:27（1.5-2 小時）',
      signupUrl: 'https://forms.gle/example',
      templateSlug: 'hsinchu-beginner-tuesday',
    },
    'zhubei-night-run-monday-3': {
      name: '2026好運跑班X混合訓練',
      focus: '透過 混合訓練，結合跑步與各項功能性體能動作，為學員建構完整的耐力與體能基礎。',
      slogan: '我們陪你扎穩根基 ─ 在本季訓練出更好的自己',
      templateSlug: 'zhubei-night-run-monday',
      customCampaignLabel: 'S1 | 2026 RUNNING CAMP',
      campaignLabel: 'S1 | 2026 RUNNING CAMP',
      classTime: '19:30（1.5-2 小時）',
    },
    'taipei-night-run-wednesday': {
      name: '2027Q1週三台北夜跑班',
      focus: '夜間團練、基礎跑力與配速控制',
      targetAudience: '剛開始跑步、想培養穩定習慣，並希望提升路跑成績、突破 PB 的跑者。',
      classTime: '19:07（1.5-2 小時）',
    },
  }, {
    'hsinchu-beginner-tuesday': sessions(['2026-10-01', '2026-12-24']),
    'zhubei-night-run-monday-3': sessions(['2026-11-17', '2027-01-05']),
    'taipei-night-run-wednesday': sessions(['2027-01-06', '2027-03-31']),
  }, {}, {}, new Date('2026-12-08T02:00:00+08:00'))

  const beginner = presented['hsinchu-beginner-tuesday']
  assert.equal(beginner.focus, '零基礎走跑入門、呼吸節奏與運動習慣建立')
  assert.equal(beginner.targetAudience, '想建立跑步習慣、循序漸進避免受傷，並已能完成 5-10KM 的跑步新手。')
  assert.equal(beginner.slogan, '與你一同跨出起點，扎實累積，跑向本季的目標')
  assert.deepEqual(beginner.trainingItems, ['穩健起步，讓跑步融入日常', '扎根訓練，建立穩定的跑步基礎', '專業課表，帶你安心起步'])
  assert.equal(beginner.classTime, '19:27（1.5-2 小時）')
  assert.equal(beginner.name, '2027Q1週四新莊初階班')
  assert.equal(beginner.templateSlug, 'xinzhuang-beginner-thursday')
  assert.equal(beginner.signupUrl, '/courses/xinzhuang-beginner-thursday/register')
  const mixed = presented['zhubei-night-run-monday-3']
  assert.equal(mixed.templateSlug, 'hsinchu-mixed-training-tuesday')
  assert.equal(mixed.campaignLabel, 'S1 | 2026 RUNNING CAMP')
  assert.equal(mixed.slogan, '我們陪你扎穩根基 ─ 在本季訓練出更好的自己')
  assert.equal(mixed.classTime, '19:30（1.5-2 小時）')
  const taipei = presented['taipei-night-run-wednesday']
  assert.equal(taipei.focus, '夜間團練、基礎跑力與配速控制')
  assert.equal(taipei.targetAudience, '剛開始跑步、想培養穩定習慣，並希望提升路跑成績、突破 PB 的跑者。')
  assert.equal(taipei.classTime, '19:07（1.5-2 小時）')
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
      displayOrder: 2,
      registrationQuestion: { enabled: true, title: '您是如何得知這門課程？', options: ['學員'], required: true },
    },
  })
  assert.equal(normalized['zhubei-night-run-monday'].signupUrl, '/courses/zhubei-night-run-monday/register')
  assert.equal(Object.hasOwn(normalized['zhubei-night-run-monday'], 'registrationQuestion'), false)
  assert.equal(Object.hasOwn(normalized['zhubei-night-run-monday'], 'displayOrder'), false)
  assert.equal(JSON.stringify(normalized).includes('$undefined'), false)
  assert.equal(normalized.mixed.registrationQuestion?.title, '您是如何得知這門課程？')
  assert.equal(normalized.mixed.displayOrder, 2)
})

test('course overview explanation drops Instagram without changing footer or class-detail copy', async () => {
  const presented = presentPublicContent({
    ...defaultSiteContent,
    coursesPage: {
      ...defaultSiteContent.coursesPage,
      guideSteps: [
        { title: '查看本期課表', description: '先依照星期、城市與上課時間，找到能穩定參加的班級。' },
        { title: '進入課程詳情', description: '點擊課表中的課程卡片，確認訓練方向、教練與適合對象。' },
        { title: '填寫專屬報名表', description: '在課程頁先看剩餘課次與費用估算，再點「登入後確認費用並報名」。有問題再問 Instagram，不必改走表單或私訊才算報名。' },
        { title: '完成匯款與核對', description: '依網站顯示的金額完成匯款，並提交銀行帳戶後五碼，財務核對無誤即完成報名。' },
      ],
      faqs: [
        { title: '請問新手可以參加嗎？', description: '可以。我們有初階班課程，請先依目前跑步經驗、訓練時間與目標，來選擇適合班級。如果對報名有任何問題，歡迎諮詢好運官方Instagram。' },
        { title: '請問下雨怎麼辦？', description: '教練團會依天候與場地狀況，決定是否調整集合地點或停課，並於班級 LINE 群組公告，出發前請留意最新消息。' },
        { title: '請問課程費用是多少？', description: '各班會先在課程頁顯示剩餘課次與新學員估算。登入報名頁後，才會依舊生、推薦人或計費起點算出你的實際金額。有問題再問 Instagram。' },
        { title: '請問可以請假嗎？', description: '可以依當期規則申請最近一堂課請假，並在本季度符合條件的其他班級課次安排補課。' },
        { title: '請問有體驗課嗎？', description: '有的。歡迎諮詢好運官方Instagram，我們將依當期名額、場地與教練安排，來確認是否能參加體驗課程。' },
      ],
    },
  }, {}, {}, {})

  const guideAndHighlights = [
    ...presented.coursesPage.guideSteps.map((step) => `${step.title}\n${step.description}`),
    ...presented.coursesPage.highlights.map((item) => `${item.title}\n${item.description}`),
  ].join('\n')
  assert.doesNotMatch(guideAndHighlights, /Instagram|instagram/)
  assert.equal(presented.coursesPage.guideSteps[0].description, '先依照星期、地區與上課時間，找到能穩定參加的班級。')
  assert.equal(presented.coursesPage.guideSteps[1].description, '點擊課表中的課程卡片，確認訓練方向、教練與適合對象。')
  assert.equal(presented.coursesPage.guideSteps[2].description, '')
  assert.equal(presented.coursesPage.guideSteps[3].description, '')
  assert.deepEqual(presented.coursesPage.faqs, [
    { title: '請問新手可以加入嗎？', description: '可以。我們有初階班課程，請先依目前跑步經驗、訓練時間與目標，來選擇適合班級。如果對報名有任何問題，歡迎諮詢好運官方Instagram。' },
    { title: '請問下雨怎麼辦？', description: '教練團會依天候與場地狀況，決定是否調整集合地點或停課，並於班級 LINE 群組公告，出發前請留意最新消息。' },
    { title: '請問課程費用是多少？', description: '各班費用與插班計價會依季度及剩餘堂數不同，請先至報名頁登入後確認本次金額；想先了解費用，也歡迎諮詢好運官方 Instagram。' },
    { title: '請問可以請假嗎？', description: '可以依當期規則申請最近一堂課請假，並在本季度符合條件的其他班級課次安排補課。' },
    { title: '請問有體驗課嗎？', description: '有的。歡迎諮詢好運官方Instagram，我們將依當期名額、場地與教練安排，來確認是否能參加體驗課程。' },
  ])
  assert.match(presented.brand.instagramUrl, /instagram\.com/i)
  assert.match(presented.brand.contactText, /Instagram/)
  assert.match(presented.testimonials.description, /Instagram/)
  assert.match(formatPublicPricing({ kind: 'ended' } as never, 'zh-TW'), /Instagram/)

  const { toEnglishWebsiteText } = await import('../lib/english-website.ts')
  for (const faq of presented.coursesPage.faqs) {
    const english = `${toEnglishWebsiteText(faq.title)} ${toEnglishWebsiteText(faq.description)}`
    assert.doesNotMatch(english, /[\u3400-\u9fff]/u)
  }
  assert.equal(toEnglishWebsiteText(presented.coursesPage.faqs[0].title), 'Can beginners join?')
  assert.equal(presented.coursesPage.guideSteps[2].title, '填寫專屬報名表')
  assert.equal(presented.coursesPage.guideSteps[3].title, '完成匯款與核對')
  assert.match(toEnglishWebsiteText('好運官方Instagram'), /Instagram/)
  assert.equal(toEnglishWebsiteText('臺北市'), 'Taipei City')
  assert.doesNotMatch(toEnglishWebsiteText('2026 Garmin Run 臺北站'), /[\u3400-\u9fff]/u)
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
  assert.equal(legacy.home.activitiesDescription, '最新活動與公告資訊，歡迎點擊查看。')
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
  assert.equal(forced.home.activitiesDescription, '最新活動與公告資訊，歡迎點擊查看。')

  const current = presentPublicContent({
    ...defaultSiteContent,
    home: {
      ...defaultSiteContent.home,
      activitiesDescription: '活動與公告整理在這裡，方便你先了解內容。',
    },
  }, {}, {}, {})
  assert.equal(current.home.activitiesDescription, '最新活動與公告資訊，歡迎點擊查看。')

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
