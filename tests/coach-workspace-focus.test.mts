import test from 'node:test'
import assert from 'node:assert/strict'
import {
  attendanceCourseOptionSuffix,
  attendanceSeasonCaption,
  coachAttendanceCourseVisible,
  courseRemainsOnCoachDuty,
  isAssignedDuty,
  isWorkbenchSeasonStatus,
  isWorkbenchSeasonVisible,
  pickAttendanceFocus,
  preferredOperatingSeasonId,
  preferredStudentSeasonId,
} from '../lib/coach-workspace-focus.ts'

const draft = { id: 'q1', code: '2027-Q1', status: 'draft', isCurrent: false }
const current = { id: 'q4', code: '2026-Q4', status: 'enrolling', isCurrent: true }
const archived = { id: 'q3', code: '2026-Q3', status: 'archived', isCurrent: false }

test('attendance default stays on the recruiting season and skips drafts', () => {
  assert.equal(preferredOperatingSeasonId([draft, current, archived]), 'q4')
  assert.equal(preferredOperatingSeasonId([draft, archived]), '')
  const focus = pickAttendanceFocus([
    {
      courseSeasonCourseId: 'draft-monday',
      seasonId: 'q1',
      seasonCode: '2027-Q1',
      seasonStatus: 'draft',
      sessionDates: ['2027-01-04'],
      startTime: '19:00',
    },
    {
      courseSeasonCourseId: 'wednesday-taipei',
      seasonId: 'q4',
      seasonCode: '2026-Q4',
      seasonStatus: 'enrolling',
      isCurrentSeason: true,
      sessionDates: ['2026-12-02', '2026-12-09'],
      startTime: '18:57',
    },
    {
      courseSeasonCourseId: 'wednesday-hsinchu',
      seasonId: 'q4',
      seasonCode: '2026-Q4',
      seasonStatus: 'enrolling',
      isCurrentSeason: true,
      sessionDates: ['2026-12-02', '2026-12-09'],
      startTime: '17:27',
    },
  ], '2026-12-09')
  assert.equal(focus.courseId, 'wednesday-hsinchu')
  assert.equal(focus.sessionDate, '2026-12-09')
  assert.equal(focus.seasonId, 'q4')
})

test('a coach with no class today lands on the next operating session, not an archived quarter', () => {
  const focus = pickAttendanceFocus([
    {
      courseSeasonCourseId: 'old',
      seasonId: 'q3',
      seasonCode: '2026-Q3',
      seasonStatus: 'archived',
      sessionDates: ['2026-12-09'],
      startTime: '07:00',
    },
    {
      courseSeasonCourseId: 'thursday',
      seasonId: 'q4',
      seasonCode: '2026-Q4',
      seasonStatus: 'enrolling',
      isCurrentSeason: true,
      sessionDates: ['2026-12-10'],
      startTime: '19:17',
    },
  ], '2026-12-09')
  assert.equal(focus.courseId, 'thursday')
  assert.equal(focus.sessionDate, '2026-12-10')
})

test('student season follows an owned active quarter, otherwise the current recruiting quarter', () => {
  assert.equal(preferredStudentSeasonId([draft, current, archived], () => false), 'q4')
  assert.equal(preferredStudentSeasonId([
    { id: 'older', code: '2026-Q2', status: 'active', isCurrent: false },
    current,
  ], (id) => id === 'older'), 'older')
  assert.equal(preferredStudentSeasonId([draft], () => false), '')
})

test('completed previous quarter stays on the coach workbench until its last class', () => {
  assert.equal(isWorkbenchSeasonStatus('completed'), true)
  assert.equal(isWorkbenchSeasonStatus('archived'), false)
  assert.equal(isWorkbenchSeasonVisible({ status: 'completed', lastClassDate: '2027-01-05' }, '2026-12-23'), true)
  assert.equal(isWorkbenchSeasonVisible({ status: 'completed', lastClassDate: '2027-01-05' }, '2027-01-06'), true)
  assert.equal(isWorkbenchSeasonVisible({ status: 'completed', lastClassDate: '2027-01-05' }, '2027-01-07'), false)
  assert.equal(isWorkbenchSeasonVisible({ status: 'archived', lastClassDate: '2026-09-30' }, '2026-12-23'), false)
})

test('finished classes drop off coach duty after the makeup day', () => {
  assert.equal(courseRemainsOnCoachDuty(['2026-12-12', '2026-12-19'], '2026-12-23'), false)
  assert.equal(courseRemainsOnCoachDuty(['2026-12-16', '2026-12-23', '2026-12-30'], '2026-12-23'), true)
  assert.equal(courseRemainsOnCoachDuty(['2026-12-22'], '2026-12-23'), true)
  assert.equal(coachAttendanceCourseVisible({ sessionDates: ['2026-12-12', '2026-12-19'] }, '2026-12-23'), false)
  assert.equal(coachAttendanceCourseVisible({ sessionDates: ['2026-12-23', '2026-12-30'] }, '2026-12-23'), true)
})

test('unfinished completed quarter is labeled by season name, not as ended', () => {
  assert.equal(attendanceSeasonCaption({
    isCurrentSeason: false,
    seasonStatus: 'completed',
    seasonName: '2026 第四季',
    lastClassDate: '2027-01-05',
  }, '2026-12-23'), '2026 第四季')
  assert.equal(attendanceCourseOptionSuffix({ seasonStatus: 'completed', lastClassDate: '2027-01-05' }, '2026-12-23'), '')
  assert.equal(attendanceSeasonCaption({ isCurrentSeason: true, seasonStatus: 'enrolling', seasonName: '2027 第一季' }, '2026-12-23'), '目前招生')
})

test('another coach’s class is not treated as the viewer’s own duty', () => {
  const other = { scheduledCoachId: 'coach-a', actualCoachId: 'coach-a', substituteCoachId: '' }
  assert.equal(isAssignedDuty(other, 'admin'), false)
  assert.equal(isAssignedDuty(other, 'coach-a'), true)
  assert.equal(isAssignedDuty({ ...other, canRespondSubstitute: true }, 'admin'), true)
  assert.equal(isAssignedDuty(other, ''), false)
})
