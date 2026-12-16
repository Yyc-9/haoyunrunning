import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const { buildWeeklySessionDates } = await import('../lib/course-pricing.ts')
const { alignVisiblePeriod } = await import('../lib/public-course-presentation.ts')
const {
  collectStoredCourseText,
  coursePeriodDayChoices,
  markCourseSessionDay,
  storedMeetingPoints,
} = await import('../lib/course-data-choices.ts')

test('marking a day writes the existing closure note and drops that billing date', () => {
  const weekly = buildWeeklySessionDates('1/7 - 3/25', '2027-Q1')
  assert.equal(weekly.includes('2027-02-04'), true)
  const closed = markCourseSessionDay({
    date: '2027-02-04',
    period: '1/7 - 3/25',
    sessionDates: weekly,
    mark: 'closed',
  })
  const cancelled = markCourseSessionDay({
    date: '2027-02-04',
    period: '1/7 - 3/25',
    sessionDates: weekly,
    mark: 'closed',
  })
  assert.deepEqual(cancelled, closed)
  assert.equal(closed.period, '1/7 - 3/25 (2/4停課一次)')
  assert.equal(closed.sessionDates.includes('2027-02-04'), false)
  assert.equal(alignVisiblePeriod(closed.period, closed.sessionDates), '1/7-3/25 (2/4停課1次)')
  assert.equal('returningFullPrice' in closed, false)
})

test('a second closure keeps the stored count word and can be restored', () => {
  const weekly = buildWeeklySessionDates('1/7 - 3/25', '2027-Q1')
  const first = markCourseSessionDay({ date: '2027-02-04', period: '1/7 - 3/25', sessionDates: weekly, mark: 'closed' })
  const second = markCourseSessionDay({ date: '2027-02-11', period: first.period, sessionDates: first.sessionDates, mark: 'closed' })
  assert.equal(second.period, '1/7 - 3/25 (2/4、2/11停課二次)')
  const restored = markCourseSessionDay({ date: '2027-02-04', period: second.period, sessionDates: second.sessionDates, mark: 'open' })
  assert.equal(restored.period, '1/7 - 3/25 (2/11停課一次)')
  assert.equal(restored.sessionDates.includes('2027-02-04'), true)
  assert.equal(restored.sessionDates.includes('2027-02-11'), false)
})

test('existing closure notes stay visible, including a date after the billed span', () => {
  const choices = coursePeriodDayChoices('10/1-12/24 (12/31停課一次)', '2026-Q4', ['2026-10-01', '2026-12-24'])
  assert.equal(choices.includes('2026-12-31'), true)
  assert.equal(choices.includes('2026-10-01'), true)
  const fullwidth = coursePeriodDayChoices('10/1-12/24 (12/31停課一次）', '2026-Q4', ['2026-10-01'])
  assert.equal(fullwidth.includes('2026-12-31'), true)
})

test('meeting points and class times come from stored values only', () => {
  assert.equal(storedMeetingPoints.includes('竹市體育場'), true)
  assert.equal(storedMeetingPoints.includes('信義區運動中心'), false)
  assert.deepEqual(collectStoredCourseText([' 竹市體育場 ', '', '竹市體育場', '台大田徑場']), ['台大田徑場', '竹市體育場'])
  assert.deepEqual(collectStoredCourseText([], 'time'), [])
  assert.deepEqual(
    collectStoredCourseText(['19:27（1.5-2 小時）', '不是時間', '05:37'], 'time'),
    ['05:37', '19:27（1.5-2 小時）'],
  )
})
