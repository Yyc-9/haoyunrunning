import assert from 'node:assert/strict'
import test from 'node:test'

import {
  coachSlotAdjustment,
  dutyStatusBuckets,
  legacyPeriodExpectedCount,
  periodExpectedBreakdown,
  type DutySummaryRow,
} from '../lib/coach-duty-summary.ts'

function row(partial: Partial<DutySummaryRow> & Pick<DutySummaryRow, 'courseSeasonCourseId' | 'sessionDate'>): DutySummaryRow {
  return {
    isCancelled: false,
    attendanceState: 'upcoming',
    leaveStatus: 'none',
    actualCoachId: 'coach-a',
    scheduledCoachId: 'coach-a',
    coachRole: 'coach',
    substituteResponse: 'none',
    ...partial,
  }
}

test('未停課的教練課次條數仍是對照口徑，不是報名人數', () => {
  const rows = [
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-a', actualCoachId: 'coach-a' }),
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-b', actualCoachId: 'coach-b' }),
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', isCancelled: true, scheduledCoachId: 'coach-c', actualCoachId: 'coach-c' }),
  ]

  assert.equal(legacyPeriodExpectedCount(rows), 2)
})

test('沒選教練時，同一班同一天的兩位教練各算一節，一位請假不扣另一位', () => {
  const rows = [
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-a', actualCoachId: 'coach-a', attendanceState: 'on_time' }),
    row({
      courseSeasonCourseId: 'class-a',
      sessionDate: '2026-12-10',
      scheduledCoachId: 'coach-b',
      actualCoachId: '',
      leaveStatus: 'approved',
      attendanceState: 'leave_approved',
    }),
  ]

  const breakdown = periodExpectedBreakdown(rows)
  assert.equal(breakdown.timetable, 2)
  assert.equal(breakdown.leaveSessions, 1)
  assert.equal(breakdown.substituteSessions, 0)
  assert.equal(breakdown.expected, 1)
  assert.equal(breakdown.attended, 1)
})

test('選了教練只算他被排到的節，扣他自己的請假和已生效代班', () => {
  const rows = [
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', attendanceState: 'on_time' }),
    row({ courseSeasonCourseId: 'class-b', sessionDate: '2026-12-11', leaveStatus: 'approved', actualCoachId: '', attendanceState: 'leave_approved' }),
    row({
      courseSeasonCourseId: 'class-c',
      sessionDate: '2026-12-12',
      leaveStatus: 'approved',
      actualCoachId: 'coach-b',
      substituteResponse: 'accepted',
      coachRole: 'substitute',
      attendanceState: 'on_time',
    }),
    row({ courseSeasonCourseId: 'class-d', sessionDate: '2026-12-13', scheduledCoachId: 'coach-b', actualCoachId: 'coach-b', attendanceState: 'on_time' }),
    row({ courseSeasonCourseId: 'class-e', sessionDate: '2026-12-14', isCancelled: true }),
  ]

  const breakdown = periodExpectedBreakdown(rows, 'coach-a')
  assert.equal(breakdown.timetable, 3)
  assert.equal(breakdown.leaveSessions, 1)
  assert.equal(breakdown.substituteSessions, 1)
  assert.equal(breakdown.expected, 1)
  assert.equal(breakdown.attended, 1)
  assert.equal(breakdown.rate, 1)
})

test('代班教練拒絕時，這一節算回原教練', () => {
  const rejected = row({
    leaveStatus: 'approved',
    substituteResponse: 'rejected',
    actualCoachId: 'coach-a',
    attendanceState: 'check_in_open',
  })
  assert.equal(coachSlotAdjustment(rejected), 'keep')
  const breakdown = periodExpectedBreakdown([rejected], 'coach-a')
  assert.equal(breakdown.expected, 1)
  assert.equal(breakdown.leaveSessions, 0)
  assert.equal(breakdown.substituteSessions, 0)
})

test('請假且代班已生效只扣一次，算代班', () => {
  const breakdown = periodExpectedBreakdown([
    row({
      leaveStatus: 'approved',
      actualCoachId: 'coach-b',
      substituteResponse: 'accepted',
      coachRole: 'substitute',
      attendanceState: 'on_time',
    }),
  ], 'coach-a')
  assert.equal(breakdown.timetable, 1)
  assert.equal(breakdown.leaveSessions, 0)
  assert.equal(breakdown.substituteSessions, 1)
  assert.equal(breakdown.expected, 0)
  assert.equal(breakdown.attended, 0)
})

test('四個狀態跟著傳入的教練課次，代班未簽到仍併入未簽到', () => {
  const rows = [
    row({ courseSeasonCourseId: 'a', sessionDate: '2026-12-10', attendanceState: 'on_time' }),
    row({ courseSeasonCourseId: 'b', sessionDate: '2026-12-10', attendanceState: 'late' }),
    row({ courseSeasonCourseId: 'e', sessionDate: '2026-12-10', attendanceState: 'makeup' }),
    row({ courseSeasonCourseId: 'c', sessionDate: '2026-12-10', attendanceState: 'not_checked_in' }),
    row({ courseSeasonCourseId: 'd', sessionDate: '2026-12-10', attendanceState: 'substitute_absent', leaveStatus: 'approved', actualCoachId: 'coach-b', substituteResponse: 'accepted' }),
  ]
  const buckets = dutyStatusBuckets(rows)
  assert.deepEqual(buckets.checkedIn.map((item) => item.courseSeasonCourseId), ['a', 'b'])
  assert.deepEqual(buckets.late.map((item) => item.courseSeasonCourseId), [])
  assert.deepEqual(buckets.makeup.map((item) => item.courseSeasonCourseId), ['e'])
  assert.deepEqual(buckets.missed.map((item) => item.courseSeasonCourseId), ['c', 'd'])
  assert.deepEqual(buckets.leave.map((item) => item.courseSeasonCourseId), ['d'])
})
