import test from 'node:test'
import assert from 'node:assert/strict'
import { medalsForDisplay, pointsBalance, pointsFromMedals } from '../lib/achievement-catalog.ts'
import { classPlanVisible, todayPlanState } from '../lib/class-session-plan.ts'
import { openCheckinSession, studentGpsFailureMessage } from '../lib/student-checkin.ts'
import { attendanceHistory, classSessionBalance } from '../lib/student-home.ts'
import {
  giftBySlug,
  raceResultNote,
  rankByPoints,
  redemptionAssignee,
  redemptionQueueLabel,
} from '../lib/student-medals.ts'

const dates = ['2026-11-06', '2026-11-13', '2026-11-20', '2026-12-11']

test('剩餘課次只扣教練到課與扣除，自己打卡不算', () => {
  const balance = classSessionBalance({
    sessionDates: dates,
    cancelledDates: new Set(['2026-11-20']),
    records: [
      { sessionDate: '2026-11-06', status: 'present' },
      { sessionDate: '2026-11-13', status: 'excused' },
    ],
  })
  assert.deepEqual(balance, { total: 3, present: 1, deducted: 0, remaining: 2, cancelled: 1 })
  const withDeduction = classSessionBalance({
    sessionDates: dates,
    cancelledDates: new Set(),
    records: [{ sessionDate: '2026-11-06', status: 'deducted' }],
  })
  assert.equal(withDeduction.remaining, 3)
})

test('歷史到課把學員打卡和教練點名分開', () => {
  const rows = attendanceHistory({
    sessionDates: dates,
    cancelledDates: new Set(),
    records: [{ sessionDate: '2026-11-06', status: 'present' }],
    checkins: new Set(['2026-11-13']),
    today: '2026-12-11',
  })
  assert.equal(rows.find((row) => row.sessionDate === '2026-11-13')?.studentCheckedIn, true)
  assert.equal(rows.find((row) => row.sessionDate === '2026-11-13')?.status, undefined)
  assert.equal(rows.some((row) => row.sessionDate === '2026-12-11'), false)
})

test('打卡只在課前課後十五分鐘，課表仍沿用 GPS 或上課前一小時', () => {
  const now = new Date('2026-12-11T19:00:00+08:00')
  assert.equal(openCheckinSession({ sessionDates: dates, cancelledDates: new Set(), startTime: '19:00', now }), '2026-12-11')
  assert.equal(openCheckinSession({ sessionDates: dates, cancelledDates: new Set(['2026-12-11']), startTime: '19:00', now }), null)
  assert.equal(todayPlanState({ sessionDate: '2026-12-11', startTime: '19:00', now, published: true, gpsUnlocked: true }), 'open')
  assert.equal(todayPlanState({ sessionDate: '2026-12-11', startTime: '19:00', now: new Date('2026-12-11T16:00:00+08:00'), published: true, gpsUnlocked: false }), 'locked')
  assert.equal(classPlanVisible({ sessionDate: '2026-12-11', startTime: '19:00', now, published: true, gpsUnlocked: true }), true)
  assert.equal(studentGpsFailureMessage.includes('口頭詢問'), true)
  assert.equal(studentGpsFailureMessage.includes('手動'), true)
})

test('四條勳章觸發線沿用既有徽章並計分', () => {
  const medals = medalsForDisplay([
    { slug: 'runner-profile', earned: true, reason: '完成個人跑者資料' },
    { slug: 'first-course', earned: true, reason: '完成新竹班報名' },
  ])
  assert.deepEqual(medals.slice(0, 4).map((medal) => medal.slug), ['runner-profile', 'first-course', 'daily-checkin', 'first-finish'])
  assert.equal(medals.find((medal) => medal.slug === 'daily-checkin')?.earned, false)
  assert.equal(pointsFromMedals(['runner-profile', 'first-course', 'first-course']), 60)
  assert.deepEqual(pointsBalance(['daily-checkin', 'first-finish'], 20), { earned: 70, spent: 20, available: 50 })
})

test('兌換單有教練進班級隊列，否則由超級管理員兜底', () => {
  assert.deepEqual(redemptionAssignee(['coach-1', 'coach-1', '']), { assignee: 'coach', coachProfileIds: ['coach-1'] })
  assert.deepEqual(redemptionAssignee([]), { assignee: 'super_admin', coachProfileIds: [] })
  assert.equal(redemptionQueueLabel({ assignee: 'coach', className: '新竹早鳥班', coachName: '範例教練' }), '新竹早鳥班 · 範例教練 的兌換隊列')
  assert.equal(redemptionQueueLabel({ assignee: 'super_admin', className: '', coachName: '' }), '超級管理員兌換隊列')
  assert.equal(giftBySlug('towel')?.cost, 1000)
  assert.equal(giftBySlug('sticker')?.cost, 90)
  assert.equal(giftBySlug('gel')?.cost, 500)
  assert.equal(giftBySlug('missing'), null)
})

test('比賽成績沿用完賽時間格式', () => {
  assert.equal(raceResultNote('1:45:20'), '完賽成績：1:45:20')
  assert.equal(raceResultNote('21:30'), '完賽成績：21:30')
  assert.equal(raceResultNote(''), null)
  assert.equal(raceResultNote('快'), null)
})

test('積分排行依分數排序', () => {
  const ranked = rankByPoints([
    { id: 'b', name: '範例乙', points: 20 },
    { id: 'a', name: '範例甲', points: 60 },
  ])
  assert.equal(ranked[0].name, '範例甲')
  assert.equal(ranked[0].rank, 1)
  assert.equal(ranked[1].rank, 2)
})
