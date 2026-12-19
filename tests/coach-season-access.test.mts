import assert from 'node:assert/strict'
import test from 'node:test'
import {
  coachCanAccessSeasonAttendance,
  coachSeasonIsReadOnly,
  seasonLastClassDate,
} from '../lib/coach-season-access.ts'

const q4 = {
  status: 'completed' as const,
  endsOn: '2026-12-31',
  courseBillingConfigs: {
    tuesday: { scheduleReady: true, sessionDates: ['2026-10-06', '2026-12-22'], returningFullPrice: 0, newFullPrice: 0, returningLateRate: 0, referredLateRate: 0, standardLateRate: 0, regularUntilSessionNumber: 1, priceLockHours: 24 },
    mixed: { scheduleReady: true, sessionDates: ['2026-11-17', '2027-01-05'], returningFullPrice: 0, newFullPrice: 0, returningLateRate: 0, referredLateRate: 0, standardLateRate: 0, regularUntilSessionNumber: 1, priceLockHours: 24 },
  },
}

test('上一季最後一堂課取各班課次裡最晚的一天', () => {
  assert.equal(seasonLastClassDate(q4), '2027-01-05')
})

test('下一季已上架且上一季標成已結束時，最後一堂課前教練仍可點名', () => {
  assert.equal(coachSeasonIsReadOnly(q4, '2026-12-19'), false)
  assert.equal(coachCanAccessSeasonAttendance(q4, { today: '2026-12-19' }), true)
  assert.equal(coachCanAccessSeasonAttendance(q4, { today: '2027-01-05' }), true)
})

test('最後一堂課之後，已結束季度只供查閱；封存季度始終只供查閱', () => {
  assert.equal(coachSeasonIsReadOnly(q4, '2027-01-06'), true)
  assert.equal(coachCanAccessSeasonAttendance(q4, { today: '2027-01-06' }), false)
  assert.equal(coachCanAccessSeasonAttendance(q4, { isAdmin: true, today: '2027-01-06' }), true)
  assert.equal(coachSeasonIsReadOnly({ ...q4, status: 'archived' }, '2026-12-19'), true)
  assert.equal(coachCanAccessSeasonAttendance({ ...q4, status: 'archived' }, { isAdmin: true, today: '2026-12-19' }), false)
})

test('招生中與進行中季度維持原本可點名', () => {
  assert.equal(coachCanAccessSeasonAttendance({ ...q4, status: 'enrolling' }, { today: '2027-02-01' }), true)
  assert.equal(coachCanAccessSeasonAttendance({ ...q4, status: 'active' }, { today: '2027-02-01' }), true)
  assert.equal(coachCanAccessSeasonAttendance({ ...q4, status: 'draft' }, { isAdmin: true, today: '2026-12-19' }), false)
})
