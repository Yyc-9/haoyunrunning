import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const {
  courseHasUpcomingSessions,
  filterLateJoinOverrides,
  pickLateJoinSeason,
  remainingLateJoinCourseSlugs,
} = await import('../lib/late-join.ts')
const { coursePublicAuthPath, coursePublicPath } = await import('../lib/public-course-slugs.ts')
const { formatLateJoinPricing, publicPricingSummary } = await import('../lib/public-course-presentation.ts')
const { calculateCourseRegistrationQuote } = await import('../lib/course-pricing.ts')
type CourseBillingConfig = import('../lib/course-pricing.ts').CourseBillingConfig

const today = new Date('2026-12-22T04:00:00.000Z')

function billing(sessionDates: string[], rates: Partial<CourseBillingConfig> = {}): CourseBillingConfig {
  return {
    scheduleReady: true,
    sessionDates,
    returningFullPrice: sessionDates.length * 450,
    newFullPrice: sessionDates.length * 500,
    returningLateRate: 450,
    referredLateRate: 450,
    standardLateRate: 500,
    regularUntilSessionNumber: 1,
    priceLockHours: 24,
    ...rates,
  }
}

const q3 = {
  id: 'q3',
  code: '2026-Q3',
  name: '2026 第三季',
  status: 'archived' as const,
  isCurrent: false,
  courseBillingConfigs: {
    'taipei-pb-tuesday': billing(['2026-09-29']),
  },
}

const q4 = {
  id: 'q4',
  code: '2026-Q4',
  name: '2026 第四季',
  status: 'completed' as const,
  isCurrent: false,
  courseOverrides: {
    'taipei-morning-run-saturday': { active: true },
    'hsinchu-beginner-tuesday-2': { active: true },
    'zhubei-night-run-monday-3': { active: true },
  },
  courseBillingConfigs: {
    'taipei-morning-run-saturday': billing(['2026-12-12', '2026-12-19']),
    'hsinchu-beginner-tuesday-2': billing(['2026-12-15', '2026-12-22', '2026-12-29']),
    'zhubei-night-run-monday-3': billing(['2026-12-15', '2026-12-22', '2026-12-29', '2027-01-05'], {
      returningLateRate: 500,
      referredLateRate: 500,
      standardLateRate: 500,
    }),
  },
}

const q1 = {
  id: 'q1',
  code: '2027-Q1',
  name: '2027 第一季',
  status: 'enrolling' as const,
  isCurrent: true,
  courseBillingConfigs: {
    'zhubei-night-run-monday-3': billing(['2027-11-17', '2027-11-24']),
    'taipei-morning-run-saturday': billing(['2027-01-09']),
  },
}

test('已上完最後一堂的班級不再視為可插班，最後一堂當天仍可插班', () => {
  assert.equal(courseHasUpcomingSessions(['2026-12-19'], '2026-12-22'), false)
  assert.equal(courseHasUpcomingSessions(['2026-12-22', '2026-12-29'], '2026-12-22'), true)
  assert.equal(courseHasUpcomingSessions(['2026-12-24'], '2026-12-25'), false)
})

test('只挑選仍有剩餘課次的已完成上一季，已封存季度不會出現', () => {
  const picked = pickLateJoinSeason([q1, q4, q3], q1, today)
  assert.equal(picked?.code, '2026-Q4')
  assert.equal(pickLateJoinSeason([q1, q3], q1, today), null)
})

test('第四季只留下還有剩餘課次的班級，週六臺北早鳥班已上完所以排除', () => {
  assert.deepEqual(remainingLateJoinCourseSlugs(q4, '2026-12-22').sort(), [
    'hsinchu-beginner-tuesday-2',
    'zhubei-night-run-monday-3',
  ])
  const visible = filterLateJoinOverrides(q4.courseOverrides, remainingLateJoinCourseSlugs(q4, '2026-12-22'))
  assert.equal('taipei-morning-run-saturday' in visible, false)
  assert.equal('zhubei-night-run-monday-3' in visible, true)
})

test('同名混合訓練用季度參數分開，第一季網址維持不變', () => {
  assert.equal(coursePublicPath('hsinchu-mixed-training-tuesday'), '/courses/hsinchu-mixed-training-tuesday')
  assert.equal(
    coursePublicPath('zhubei-night-run-monday-3', '', '2026-Q4'),
    '/courses/hsinchu-mixed-training-tuesday?season=2026-Q4',
  )
  assert.equal(
    coursePublicAuthPath('zhubei-night-run-monday-3', '/register', '2026-Q4'),
    '/courses/hsinchu-mixed-training-tuesday/register?season=2026-Q4&auth=login',
  )
})

test('第四季插班依剩餘堂數計價，混合訓練沿用每堂 500', () => {
  const tuesday = publicPricingSummary(q4.courseBillingConfigs['hsinchu-beginner-tuesday-2'], today)
  const mixed = publicPricingSummary(q4.courseBillingConfigs['zhubei-night-run-monday-3'], today)
  assert.equal(tuesday?.sessionCount, 2)
  assert.equal(tuesday?.amount, 1000)
  assert.equal(mixed?.sessionCount, 3)
  assert.equal(mixed?.amount, 1500)
  assert.match(formatLateJoinPricing(tuesday!), /第四季插班/)
  assert.match(formatLateJoinPricing(tuesday!), /還有 2 堂/)

  const returning = calculateCourseRegistrationQuote({
    config: q4.courseBillingConfigs['hsinchu-beginner-tuesday-2'],
    isReturning: true,
    referrerProvided: false,
    referrerVerified: false,
    billingStartSessionDate: '2026-12-22',
    now: today,
  })
  assert.equal(returning.enrollmentTiming, 'late')
  assert.equal(returning.amount, 900)
  assert.equal(returning.chargedSessionCount, 2)
  assert.equal(returning.unitRate, 450)
})

test('全部第四季班級上完後，前台不再帶出插班季', () => {
  assert.equal(pickLateJoinSeason([q1, q4, q3], q1, new Date('2027-01-06T04:00:00.000Z')), null)
})

test('課程列表把第四季併進同一張課表，不再另開插班區塊', async () => {
  const { readFileSync } = await import('node:fs')
  const table = readFileSync(new URL('../components/CoursesTable.tsx', import.meta.url), 'utf8')
  const section = readFileSync(new URL('../components/CoursesSection.tsx', import.meta.url), 'utf8')
  assert.match(table, /sourceLateJoinCourses/)
  assert.match(table, /第四季插班/)
  assert.match(table, /bg-amber-50/)
  assert.doesNotMatch(section, /2026 第四季尚未上完的班級|尚未上完的班級`/)
  assert.doesNotMatch(section, /CoursesTable courses=\{sourceLateJoinCourses\}/)
  assert.equal((section.match(/<CoursesTable \/>/g) || []).length, 1)
})
