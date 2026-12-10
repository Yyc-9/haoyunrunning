import assert from 'node:assert/strict'
import test from 'node:test'

import {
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
    ...partial,
  }
}

test('改前期間應到是未停課的教練課次條數，不是報名人數', () => {
  const rows = [
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-a', actualCoachId: 'coach-a' }),
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-b', actualCoachId: 'coach-b' }),
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', isCancelled: true, scheduledCoachId: 'coach-c', actualCoachId: 'coach-c' }),
  ]

  assert.equal(legacyPeriodExpectedCount(rows), 2)
})

test('改後按課表節計算，同一班同一天只算一節，並扣掉請假與代班', () => {
  const rows = [
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10' }),
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-b', actualCoachId: 'coach-b' }),
    row({
      courseSeasonCourseId: 'class-b',
      sessionDate: '2026-12-10',
      leaveStatus: 'approved',
      actualCoachId: '',
      attendanceState: 'leave_approved',
    }),
    row({
      courseSeasonCourseId: 'class-c',
      sessionDate: '2026-12-11',
      leaveStatus: 'approved',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      coachRole: 'substitute',
      attendanceState: 'on_time',
    }),
    row({
      courseSeasonCourseId: 'class-d',
      sessionDate: '2026-12-12',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      coachRole: 'substitute',
      attendanceState: 'substitute_absent',
    }),
    row({ courseSeasonCourseId: 'class-e', sessionDate: '2026-12-13', isCancelled: true }),
  ]

  const breakdown = periodExpectedBreakdown(rows)
  assert.equal(breakdown.timetable, 4)
  assert.equal(breakdown.leaveSessions, 2)
  assert.equal(breakdown.substituteSessions, 1)
  assert.equal(breakdown.expected, 1)
  assert.equal(legacyPeriodExpectedCount(rows), 5)
})

test('請假與代班落在同一節只扣一次', () => {
  const breakdown = periodExpectedBreakdown([
    row({
      courseSeasonCourseId: 'class-a',
      sessionDate: '2026-12-10',
      leaveStatus: 'approved',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      coachRole: 'substitute',
    }),
  ])

  assert.equal(breakdown.timetable, 1)
  assert.equal(breakdown.leaveSessions, 1)
  assert.equal(breakdown.substituteSessions, 0)
  assert.equal(breakdown.expected, 0)
})

test('管理員四個狀態可下鑽，代班未簽到併入未簽到，待班與完成分開', () => {
  const rows = [
    row({ courseSeasonCourseId: 'a', sessionDate: '2026-12-10', attendanceState: 'on_time' }),
    row({ courseSeasonCourseId: 'b', sessionDate: '2026-12-10', attendanceState: 'late' }),
    row({ courseSeasonCourseId: 'c', sessionDate: '2026-12-10', attendanceState: 'not_checked_in' }),
    row({
      courseSeasonCourseId: 'd',
      sessionDate: '2026-12-10',
      attendanceState: 'substitute_absent',
      leaveStatus: 'approved',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      coachRole: 'substitute',
    }),
    row({
      courseSeasonCourseId: 'e',
      sessionDate: '2026-12-10',
      attendanceState: 'leave_approved',
      leaveStatus: 'approved',
      actualCoachId: '',
    }),
    row({
      courseSeasonCourseId: 'f',
      sessionDate: '2026-12-10',
      attendanceState: 'on_time',
      leaveStatus: 'approved',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      coachRole: 'substitute',
    }),
  ]
  const buckets = dutyStatusBuckets(rows)

  assert.deepEqual(buckets.checkedIn.map((item) => item.courseSeasonCourseId), ['a', 'f'])
  assert.deepEqual(buckets.late.map((item) => item.courseSeasonCourseId), ['b'])
  assert.deepEqual(buckets.missed.map((item) => item.courseSeasonCourseId), ['c', 'd'])
  assert.deepEqual(buckets.leave.map((item) => item.courseSeasonCourseId), ['d', 'e', 'f'])
  assert.deepEqual(buckets.awaitingSubstitute.map((item) => item.courseSeasonCourseId), ['e'])
  assert.deepEqual(buckets.substituteCompleted.map((item) => item.courseSeasonCourseId), ['f'])
})
