import assert from 'node:assert/strict'
import test from 'node:test'

import { coachMakeupRate, formatCoachMakeupRate } from '../lib/coach-makeup-rate.ts'

const coach = 'coach-a'

test('補簽率只算教練自己已完成的上班打卡', () => {
  const rate = coachMakeupRate([
    { actualCoachId: coach, checkedInAt: '2026-12-21T10:50:00.000Z', attendanceState: 'on_time' },
    { actualCoachId: coach, checkedInAt: '2026-12-21T12:10:00.000Z', attendanceState: 'on_time' },
    { actualCoachId: coach, checkedInAt: '2026-12-22T02:10:00.000Z', attendanceState: 'makeup' },
    { actualCoachId: coach, checkedInAt: '', attendanceState: 'not_checked_in' },
    { actualCoachId: coach, checkedInAt: '2026-12-22T02:10:00.000Z', attendanceState: 'makeup', manualCorrection: true },
    { actualCoachId: coach, checkedInAt: '2026-12-21T10:50:00.000Z', attendanceState: 'on_time', isCancelled: true },
    { actualCoachId: 'coach-b', checkedInAt: '2026-12-22T02:10:00.000Z', attendanceState: 'makeup' },
  ], coach)

  assert.equal(rate.makeupCount, 1)
  assert.equal(rate.checkinCount, 3)
  assert.equal(rate.rate, 1 / 3)
  assert.equal(formatCoachMakeupRate(rate.rate), '33%')
  assert.equal(formatCoachMakeupRate(null), '—')
})
