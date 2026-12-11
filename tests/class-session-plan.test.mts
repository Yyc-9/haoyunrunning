import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { isProxyAttendance, noteForCoachMark, studentOfficialRate, validStudentGps } from '../lib/attendance-mark.ts'
import { classPlanQueryDates, classPlanVisible, classSessionPlansFromPayload, coachPlanNoticeState, coachPlanReminderDue, encodeClassSessionPlan, matchPublishedClassPlans, parseClassSessionPlan, unpublishedClassPlanDraft, visibleClassPlans, type ClassSessionPlan } from '../lib/class-session-plan.ts'

test('教練代打會留下標記，學員自打卡只解鎖課表', () => {
  assert.equal(noteForCoachMark('補記', 'present'), '【代打】補記')
  assert.equal(noteForCoachMark('【代打】補記', 'excused'), '補記')
  assert.equal(isProxyAttendance('present', '【代打】'), true)
  assert.equal(isProxyAttendance('excused', '【代打】'), false)
  const rate = studentOfficialRate([{ status: 'present' }, { status: 'excused' }], 4)
  assert.equal(rate?.present, 1)
  assert.equal(rate?.rate, 0.25)
})

test('學員打卡必須有有效 GPS，沒有手動座標', () => {
  assert.equal(validStudentGps(25.03, 121.56), true)
  assert.equal(validStudentGps('', ''), false)
  assert.equal(validStudentGps(120, 10), false)
})

test('課表可提前發布，學員要到課前 1 小時或 GPS 成功才看得到', () => {
  const sessionDate = '2026-12-11'
  const startTime = '19:30'
  const early = new Date('2026-12-11T09:00:00.000Z')
  const insideHour = new Date('2026-12-11T10:40:00.000Z')
  assert.equal(classPlanVisible({ sessionDate, startTime, now: early, published: true, gpsUnlocked: false }), false)
  assert.equal(classPlanVisible({ sessionDate, startTime, now: early, published: true, gpsUnlocked: true }), true)
  assert.equal(classPlanVisible({ sessionDate, startTime, now: insideHour, published: true, gpsUnlocked: false }), true)
  assert.equal(classPlanVisible({ sessionDate, startTime, now: insideHour, published: false, gpsUnlocked: true }), false)
  assert.equal(coachPlanReminderDue({ sessionDate, startTime, now: early, published: false }), false)
  assert.equal(coachPlanReminderDue({ sessionDate, startTime, now: insideHour, published: false }), true)
  assert.equal(coachPlanReminderDue({ sessionDate, startTime, now: insideHour, published: true }), false)
})

test('學員只能看到自己班級、且已到開放時間或已 GPS 解鎖的課表', () => {
  const note = encodeClassSessionPlan({
    courseSeasonCourseId: 'class-a',
    sessionDate: '2026-12-11',
    startTime: '19:30',
    title: '節奏跑',
    body: '熱身後 3 公里',
    publishedAt: '2026-12-10T01:00:00.000Z',
  })
  const early = new Date('2026-12-11T09:00:00.000Z')
  const rows = [{ id: 'plan-1', coach_id: 'coach-a', note }]
  assert.equal(visibleClassPlans({ rows, courseIds: new Set(['class-a']), unlockedKeys: new Set(), now: early }).length, 0)
  assert.equal(visibleClassPlans({ rows, courseIds: new Set(['class-a']), unlockedKeys: new Set(['class-a:2026-12-11']), now: early }).length, 1)
  assert.equal(visibleClassPlans({ rows, courseIds: new Set(['other']), unlockedKeys: new Set(['class-a:2026-12-11']), now: early }).length, 0)
})

test('班級課表可以從既有備註欄讀回', () => {
  const note = encodeClassSessionPlan({
    courseSeasonCourseId: 'class-a',
    sessionDate: '2026-12-11',
    startTime: '19:30',
    title: '節奏跑',
    body: '熱身後 3 公里',
    publishedAt: '2026-12-10T01:00:00.000Z',
  })
  assert.equal(parseClassSessionPlan(note)?.title, '節奏跑')
  assert.equal(parseClassSessionPlan('一般備註'), null)
})

function plan(overrides: Partial<ClassSessionPlan> = {}): ClassSessionPlan {
  return {
    courseSeasonCourseId: 'class-a',
    sessionDate: '2026-12-11',
    startTime: '19:30',
    title: '節奏跑',
    body: '熱身後 3 公里',
    publishedAt: '2026-12-10T01:00:00.000Z',
    ...overrides,
  }
}

test('讀回只對上同一班級、同一上課日、同一開始時間', () => {
  const sessions = [
    { id: 'a-1930', courseSeasonCourseId: 'class-a', sessionDate: '2026-12-11', startTime: '19:30' },
    { id: 'a-2030', courseSeasonCourseId: 'class-a', sessionDate: '2026-12-11', startTime: '20:30' },
    { id: 'b-1930', courseSeasonCourseId: 'class-b', sessionDate: '2026-12-11', startTime: '19:30' },
    { id: 'a-next', courseSeasonCourseId: 'class-a', sessionDate: '2026-12-12', startTime: '19:30' },
  ]
  const matched = matchPublishedClassPlans(sessions, [plan({ startTime: '19:30:00' })])
  assert.deepEqual(matched.published, { 'a-1930': true })
  assert.equal(matched.bodies['a-1930'], '熱身後 3 公里')
  assert.equal(matched.bodies['a-2030'], undefined)
  assert.deepEqual(classPlanQueryDates([{ sessionDate: '2026-12-11' }, { sessionDate: 'bad' }, { sessionDate: '2026-12-11' }, { sessionDate: '2026-12-18' }]), ['2026-12-11', '2026-12-18'])
})

test('重新進入後已發布的課讀回內容，且不再彈未發布通知', () => {
  const now = new Date('2026-12-11T10:40:00.000Z')
  const sessions = [
    { id: 'first', courseName: '台北夜跑', courseSeasonCourseId: 'class-a', sessionDate: '2026-12-11', startTime: '19:30' },
    { id: 'second', courseName: '新竹晨跑', courseSeasonCourseId: 'class-b', sessionDate: '2026-12-11', startTime: '19:30' },
  ]
  const saved = coachPlanNoticeState({
    sessions,
    plans: [plan({ body: '主課 8 公里節奏' })],
    now,
  })
  assert.equal(saved.published.first, true)
  assert.equal(saved.drafts.first, '主課 8 公里節奏')
  assert.equal(saved.published.second, undefined)
  assert.equal(saved.drafts.second, unpublishedClassPlanDraft)
  assert.deepEqual(saved.reminders.map((session) => session.id), ['second'])

  const fresh = coachPlanNoticeState({ sessions: [sessions[1]], plans: [], now })
  assert.equal(fresh.published.second, undefined)
  assert.equal(fresh.drafts.second, unpublishedClassPlanDraft)
  assert.equal(fresh.reminders.length, 1)

  const editing = coachPlanNoticeState({
    sessions,
    plans: [plan({ body: '主課 8 公里節奏' })],
    now,
    draft: '教練正在改',
    draftSessionId: 'first',
  })
  assert.equal(editing.drafts.first, '教練正在改')
  assert.equal(editing.published.first, true)
  assert.equal(editing.reminders.length, 1)
})

test('課表讀回只收下帶有班級、日期與發布時間的資料', () => {
  const parsed = classSessionPlansFromPayload({
    plans: [
      plan(),
      { id: 'extra', ...plan({ courseSeasonCourseId: 'class-b', body: '另一堂' }) },
      { courseSeasonCourseId: 'class-c', sessionDate: '2026-12-11' },
      null,
    ],
  })
  assert.equal(parsed.length, 2)
  assert.equal(parsed[1].body, '另一堂')
  assert.deepEqual(classSessionPlansFromPayload({}), [])
  assert.deepEqual(classSessionPlansFromPayload(null), [])
})

test('發布框會讀回課表，仍只列出第一堂，未發布時保留原來的預設句', () => {
  const source = readFileSync(new URL('../components/coach/ClassSessionPlanNotice.tsx', import.meta.url), 'utf8')
  assert.match(source, /\/api\/coach\/class-plans\?sessionDate=/)
  assert.match(source, /cache: 'no-store'/)
  assert.match(source, /if \(preview\) return/)
  assert.match(source, /today\.slice\(0, 1\)/)
  assert.match(source, /coachPlanNoticeState/)
  assert.match(source, /unpublishedClassPlanDraft/)
  assert.equal(unpublishedClassPlanDraft, '熱身後按配速完成今天的主課。')
})
