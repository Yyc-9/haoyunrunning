import assert from 'node:assert/strict'
import test from 'node:test'

import { isProxyAttendance, noteForCoachMark, studentOfficialRate, validStudentGps } from '../lib/attendance-mark.ts'
import { classPlanVisible, coachPlanReminderDue, encodeClassSessionPlan, parseClassSessionPlan, visibleClassPlans } from '../lib/class-session-plan.ts'

test('教練代打會留下標記，學員自打卡不算官方到課', () => {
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
