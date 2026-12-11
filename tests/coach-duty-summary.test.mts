import assert from 'node:assert/strict'
import test from 'node:test'

import {
  coachAttendanceRate,
  dutyRowMatchesCoach,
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

test('按教練各算各的再加總，同一班同一天的兩位教練不併成一節', () => {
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
  // 第一批會把 class-a 兩位教練併成 1 節，應到是 1。本批各算各的，應到是 2。
  assert.equal(breakdown.timetable, 5)
  assert.equal(breakdown.leaveSessions, 2)
  assert.equal(breakdown.substituteSessions, 1)
  assert.equal(breakdown.expected, 2)
  assert.equal(legacyPeriodExpectedCount(rows), 5)

  const coachA = periodExpectedBreakdown(rows, 'coach-a')
  assert.equal(coachA.timetable, 4)
  assert.equal(coachA.leaveSessions, 2)
  assert.equal(coachA.substituteSessions, 1)
  assert.equal(coachA.expected, 1)

  const coachB = periodExpectedBreakdown(rows, 'coach-b')
  assert.equal(coachB.timetable, 1)
  assert.equal(coachB.expected, 1)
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

test('同一班同一天，一位教練請假不會把另一位教練的節一起扣掉', () => {
  const breakdown = periodExpectedBreakdown([
    row({ courseSeasonCourseId: 'class-a', sessionDate: '2026-12-10', scheduledCoachId: 'coach-a', actualCoachId: 'coach-a' }),
    row({
      courseSeasonCourseId: 'class-a',
      sessionDate: '2026-12-10',
      scheduledCoachId: 'coach-b',
      actualCoachId: '',
      leaveStatus: 'approved',
    }),
  ])

  assert.equal(breakdown.timetable, 2)
  assert.equal(breakdown.leaveSessions, 1)
  assert.equal(breakdown.expected, 1)
})

test('代班教練拒絕時，這一節算回原教練，已核准請假也不扣', () => {
  const rows = [
    row({
      courseSeasonCourseId: 'class-a',
      sessionDate: '2026-12-10',
      leaveStatus: 'approved',
      substituteResponse: 'rejected',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-a',
      substituteCoachId: 'coach-c',
      attendanceState: 'not_checked_in',
    }),
  ]

  const breakdown = periodExpectedBreakdown(rows, 'coach-a')
  assert.equal(breakdown.timetable, 1)
  assert.equal(breakdown.leaveSessions, 0)
  assert.equal(breakdown.substituteSessions, 0)
  assert.equal(breakdown.expected, 1)
  assert.equal(dutyRowMatchesCoach(rows[0], 'coach-c'), true)
  assert.equal(periodExpectedBreakdown(rows, 'coach-c').expected, 0)
})

test('代班尚未接受時不扣，接受後才從原教練扣一次', () => {
  const pending = periodExpectedBreakdown([
    row({
      courseSeasonCourseId: 'class-a',
      sessionDate: '2026-12-10',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      substituteResponse: 'pending',
    }),
  ])
  assert.equal(pending.expected, 1)

  const accepted = periodExpectedBreakdown([
    row({
      courseSeasonCourseId: 'class-a',
      sessionDate: '2026-12-10',
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      substituteResponse: 'accepted',
      coachRole: 'substitute',
    }),
  ])
  assert.equal(accepted.substituteSessions, 1)
  assert.equal(accepted.expected, 0)
})

test('教練到課率只算應到節，和學員點名無關', () => {
  const rows = [
    row({ scheduledCoachId: 'coach-a', attendanceState: 'on_time' }),
    row({ scheduledCoachId: 'coach-a', courseSeasonCourseId: 'b', sessionDate: '2026-12-11', attendanceState: 'late' }),
    row({ scheduledCoachId: 'coach-a', courseSeasonCourseId: 'c', sessionDate: '2026-12-12', attendanceState: 'not_checked_in' }),
    row({
      scheduledCoachId: 'coach-a',
      courseSeasonCourseId: 'd',
      sessionDate: '2026-12-13',
      leaveStatus: 'approved',
      actualCoachId: '',
      attendanceState: 'leave_approved',
    }),
    row({ scheduledCoachId: 'coach-b', actualCoachId: 'coach-b', courseSeasonCourseId: 'e', attendanceState: 'on_time' }),
  ]
  const coachA = coachAttendanceRate(rows, 'coach-a')
  assert.equal(coachA.expected, 3)
  assert.equal(coachA.attended, 2)
  assert.equal(coachA.rate, 2 / 3)
  const everyone = coachAttendanceRate(rows)
  assert.equal(everyone.expected, 4)
  assert.equal(everyone.attended, 3)

  const coveredBySomeoneElse = coachAttendanceRate([
    row({
      scheduledCoachId: 'coach-a',
      actualCoachId: 'coach-b',
      substituteResponse: 'pending',
      attendanceState: 'on_time',
    }),
  ], 'coach-a')
  assert.equal(coveredBySomeoneElse.expected, 1)
  assert.equal(coveredBySomeoneElse.attended, 0)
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
