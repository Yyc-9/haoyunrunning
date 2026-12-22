import assert from 'node:assert/strict'
import test from 'node:test'

import {
  canChangeSubstituteAtState,
  canCoachRequestLeave,
  canCoachViewCheckInControl,
  canRecordCoachCheckin,
  canRequestLeaveAtState,
  canReviewLeaveAtState,
  coachDutyActionCoachId,
  coachCheckinIsMakeup,
  coachDutyLeaveWindow,
  coachDutyMakeupOpen,
  coachDutyPunctuality,
  coachDutyWindow,
  resolveCoachDutyAttendanceState,
} from '../lib/coach-duty-policy.ts'
import { APP_TIME_ZONE_LABEL } from '../lib/app-time.ts'

test('所有可見時區名稱統一為 UTC+8', () => {
  assert.equal(APP_TIME_ZONE_LABEL, 'UTC+8')
})

test('教練本人簽到與點名於課前四十五分鐘開放並於當天二十四點關閉', () => {
  const window = coachDutyWindow(
    '2026-07-14',
    '19:00',
    new Date('2026-07-14T10:15:00.000Z'),
  )

  assert.equal(window.opensAt?.toISOString(), '2026-07-14T10:15:00.000Z')
  assert.equal(window.startsAt?.toISOString(), '2026-07-14T11:00:00.000Z')
  assert.equal(window.closesAt?.toISOString(), '2026-07-14T16:00:00.000Z')
  assert.equal(window.phase, 'open')
  assert.equal(coachDutyWindow('2026-07-14', '19:00', new Date('2026-07-14T10:14:59.000Z')).phase, 'upcoming')
  assert.equal(coachDutyWindow('2026-07-14', '19:00', new Date('2026-07-14T15:59:59.000Z')).phase, 'open')
  assert.equal(coachDutyWindow('2026-07-14', '19:00', new Date('2026-07-14T16:00:00.000Z')).phase, 'closed')
})

test('請假與代班仍沿用課前十五分鐘至課後十五分鐘', () => {
  const window = coachDutyLeaveWindow(
    '2026-07-14',
    '19:00',
    new Date('2026-07-14T10:45:00.000Z'),
  )

  assert.equal(window.opensAt?.toISOString(), '2026-07-14T10:45:00.000Z')
  assert.equal(window.closesAt?.toISOString(), '2026-07-14T11:15:00.000Z')
  assert.equal(window.phase, 'open')
  assert.equal(coachDutyLeaveWindow('2026-07-14', '19:00', new Date('2026-07-14T11:15:00.000Z')).phase, 'open')
  assert.equal(coachDutyLeaveWindow('2026-07-14', '19:00', new Date('2026-07-14T11:15:01.000Z')).phase, 'closed')
})

test('當天窗口內的本人打卡都算簽到，不再分成遲到', () => {
  assert.equal(
    coachDutyPunctuality('2026-07-14', '19:00', new Date('2026-07-14T10:59:00.000Z')),
    'on_time',
  )
  assert.equal(
    coachDutyPunctuality('2026-07-14', '19:00', new Date('2026-07-14T11:01:00.000Z')),
    'on_time',
  )
  assert.equal(
    coachDutyPunctuality('2026-07-14', '19:00', new Date('2026-07-14T15:59:00.000Z')),
    'on_time',
  )
  assert.equal(
    coachDutyPunctuality('2026-07-14', '19:00', new Date('2026-07-14T16:00:00.000Z')),
    'on_time',
  )
  assert.equal(
    coachDutyPunctuality('2026-07-14', '19:00', new Date('2026-07-15T16:00:00.000Z')),
    null,
  )
})

test('隔天可以補簽，再晚一天就關閉', () => {
  assert.equal(coachDutyMakeupOpen('2026-07-14', new Date('2026-07-14T15:59:00.000Z')), false)
  assert.equal(coachDutyMakeupOpen('2026-07-14', new Date('2026-07-14T16:00:00.000Z')), true)
  assert.equal(coachDutyMakeupOpen('2026-07-14', new Date('2026-07-15T15:59:00.000Z')), true)
  assert.equal(coachDutyMakeupOpen('2026-07-14', new Date('2026-07-15T16:00:00.000Z')), false)
  assert.equal(coachCheckinIsMakeup('2026-07-14', '2026-07-14T15:30:00.000Z'), false)
  assert.equal(coachCheckinIsMakeup('2026-07-14', '2026-07-14T16:10:00.000Z'), true)
  assert.equal(coachCheckinIsMakeup('2026-07-14', '2026-07-14T16:10:00.000Z', true), false)
})

test('未簽到判定依固定優先順序，不看課程結束時間', () => {
  const closed = new Date('2026-07-15T16:00:00.000Z')
  const makeupDay = new Date('2026-07-14T16:10:00.000Z')
  const openBeforeStart = new Date('2026-07-14T10:50:00.000Z')
  const openAfterStart = new Date('2026-07-14T11:05:00.000Z')
  const beforeWindow = new Date('2026-07-14T10:14:00.000Z')
  const base = {
    sessionDate: '2026-07-14',
    startTime: '19:00',
    now: closed,
    checkedInPunctuality: null,
    leaveApproved: false,
    hasActualCoach: true,
    isSubstitute: false,
    cancelled: false,
  } as const

  assert.equal(resolveCoachDutyAttendanceState({ ...base, cancelled: true, checkedInPunctuality: 'late' }), 'cancelled')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, startTime: '', checkedInPunctuality: 'on_time' }), 'missing_start_time')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, checkedInPunctuality: 'on_time' }), 'on_time')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, checkedInPunctuality: 'late' }), 'on_time')
  assert.equal(resolveCoachDutyAttendanceState({
    ...base,
    leaveApproved: true,
    hasActualCoach: false,
    isSubstitute: true,
  }), 'leave_approved')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, now: beforeWindow }), 'upcoming')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, now: openBeforeStart }), 'check_in_open')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, now: openAfterStart }), 'check_in_open')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, now: makeupDay }), 'makeup_open')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, checkedInPunctuality: 'late', checkedInAt: '2026-07-14T16:10:00.000Z' }), 'makeup')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, isSubstitute: true }), 'substitute_absent')
  assert.equal(resolveCoachDutyAttendanceState(base), 'not_checked_in')
  assert.equal(coachDutyPunctuality('2026-07-14', '19:00', openBeforeStart), 'on_time')
  assert.equal(coachDutyPunctuality('2026-07-14', '19:00', openAfterStart), 'on_time')
})

test('停課、缺少時間、請假及代班未到各自保留不同事實', () => {
  const base = {
    sessionDate: '2026-07-14',
    startTime: '19:00',
    now: new Date('2026-07-15T16:00:00.000Z'),
    checkedInPunctuality: null,
    leaveApproved: false,
    hasActualCoach: true,
    isSubstitute: false,
    cancelled: false,
  } as const

  assert.equal(resolveCoachDutyAttendanceState({ ...base, cancelled: true }), 'cancelled')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, startTime: '' }), 'missing_start_time')
  assert.equal(resolveCoachDutyAttendanceState({
    ...base,
    leaveApproved: true,
    hasActualCoach: false,
  }), 'leave_approved')
  assert.equal(resolveCoachDutyAttendanceState({ ...base, isSubstitute: true }), 'substitute_absent')
  assert.equal(resolveCoachDutyAttendanceState(base), 'not_checked_in')
})

test('原定教練申請請假不受簽到時間窗限制', () => {
  const base = {
    cancelled: false,
    scheduledCoachId: 'coach-a',
    userId: 'coach-a',
    leaveStatus: 'none' as const,
    substituteResponse: 'none' as const,
    hasCheckin: false,
  }

  assert.equal(canCoachRequestLeave(base), true)
  assert.equal(canCoachRequestLeave({ ...base, hasCheckin: true }), false)
  assert.equal(canCoachRequestLeave({ ...base, cancelled: true }), false)
  assert.equal(canCoachRequestLeave({ ...base, userId: 'coach-b' }), false)
  assert.equal(canCoachRequestLeave({ ...base, userId: 'admin-a', isAdmin: true }), true)
  assert.equal(canCoachRequestLeave({ ...base, hasCheckin: true, userId: 'admin-a', isAdmin: true }), false)
})

test('實際授課教練可持續看到簽到控制，是否開放由時間窗另行決定', () => {
  const base = {
    cancelled: false,
    actualCoachId: 'coach-a',
    userId: 'coach-a',
    scheduledCoachId: 'coach-a',
    leaveStatus: 'none' as const,
  }

  assert.equal(canCoachViewCheckInControl(base), true)
  assert.equal(canCoachViewCheckInControl({ ...base, cancelled: true }), false)
  assert.equal(canCoachViewCheckInControl({ ...base, userId: 'coach-b' }), false)
  assert.equal(canCoachViewCheckInControl({ ...base, leaveStatus: 'approved' }), false)
  assert.equal(canCoachViewCheckInControl({ ...base, userId: 'admin-a', isAdmin: true }), true)
  assert.equal(canCoachViewCheckInControl({
    ...base,
    actualCoachId: 'coach-b',
    leaveStatus: 'approved',
    userId: 'admin-a',
    isAdmin: true,
  }), true)
})

test('管理員可操作任一課次，但簽到與請假仍寫入該堂對應教練', () => {
  const assignment = {
    actualCoachId: 'actual-coach',
    scheduledCoachId: 'scheduled-coach',
  }

  assert.equal(coachDutyActionCoachId({
    ...assignment,
    action: 'check_in',
    isAdmin: true,
    userId: 'admin-a',
  }), 'actual-coach')
  assert.equal(coachDutyActionCoachId({
    ...assignment,
    action: 'request_leave',
    isAdmin: true,
    userId: 'admin-a',
  }), 'scheduled-coach')
  assert.equal(coachDutyActionCoachId({
    ...assignment,
    action: 'check_in',
    isAdmin: false,
    userId: 'other-coach',
  }), null)
  assert.equal(coachDutyActionCoachId({
    ...assignment,
    action: 'request_leave',
    isAdmin: false,
    userId: 'other-coach',
  }), null)
})

test('狀態 guard 拒絕停課、已簽到與已結束的一般轉換', () => {
  const base = {
    cancelled: false,
    hasCheckin: false,
    leaveStatus: 'none' as const,
    substituteResponse: 'none' as const,
    windowPhase: 'open' as const,
  }

  assert.equal(canRequestLeaveAtState(base), true)
  assert.equal(canRequestLeaveAtState({ ...base, hasCheckin: true }), false)
  assert.equal(canRequestLeaveAtState({ ...base, cancelled: true }), false)
  assert.equal(canRequestLeaveAtState({ ...base, windowPhase: 'closed' }), false)
  assert.equal(canRequestLeaveAtState({ ...base, windowPhase: 'closed', isAdmin: true, hasReason: true }), true)
  assert.equal(canChangeSubstituteAtState({ ...base, windowPhase: 'closed', isAdmin: true, hasReason: true }), true)
  assert.equal(canChangeSubstituteAtState({ ...base, windowPhase: 'closed', isAdmin: true }), false)
})

test('管理員可核對待安排代班或待回覆的請假，不誤用申請請假 guard', () => {
  const base = {
    cancelled: false,
    hasCheckin: false,
    leaveStatus: 'requested' as const,
    decision: 'approved' as const,
    windowPhase: 'open' as const,
  }

  assert.equal(canReviewLeaveAtState(base), true)
  assert.equal(canReviewLeaveAtState({ ...base, decision: 'rejected', hasReason: true }), true)
  assert.equal(canReviewLeaveAtState({ ...base, decision: 'rejected' }), false)
  assert.equal(canReviewLeaveAtState({ ...base, windowPhase: 'closed', hasReason: true }), true)
  assert.equal(canReviewLeaveAtState({ ...base, leaveStatus: 'approved' }), false)
})

test('簽到 guard 只允許本堂實際教練在時間窗內簽到', () => {
  const base = {
    cancelled: false,
    hasCheckin: false,
    actualCoachId: 'coach-b',
    scheduledCoachId: 'coach-a',
    leaveStatus: 'approved' as const,
    userId: 'coach-b',
    windowPhase: 'open' as const,
  }

  assert.equal(canRecordCoachCheckin(base), true)
  assert.equal(canRecordCoachCheckin({ ...base, userId: 'coach-a' }), false)
  assert.equal(canRecordCoachCheckin({ ...base, hasCheckin: true }), false)
  assert.equal(canRecordCoachCheckin({ ...base, windowPhase: 'closed' }), false)
  assert.equal(canRecordCoachCheckin({ ...base, windowPhase: 'closed', makeupOpen: true }), true)
  assert.equal(canRecordCoachCheckin({ ...base, windowPhase: 'closed', makeupOpen: true, isAdmin: true }), false)
  assert.equal(canRecordCoachCheckin({ ...base, actualCoachId: 'coach-a', userId: 'coach-a', leaveStatus: 'approved' }), false)
})
