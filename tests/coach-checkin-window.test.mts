import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  coachAttendanceStartTime,
  coachAttendanceWindowOpen,
  coachDutyWindow,
} from '../lib/coach-duty-policy.ts'

test('點名與教練簽到共用課前四十五分鐘至當天二十四點', () => {
  assert.equal(coachAttendanceStartTime('19:00', '19:27（1.5-2 小時）'), '19:00')
  assert.equal(coachAttendanceStartTime('', '19:27（1.5-2 小時）'), '19:27')
  assert.equal(coachAttendanceWindowOpen('2026-12-22', '19:00', '', new Date('2026-12-22T10:15:00.000Z')), true)
  assert.equal(coachAttendanceWindowOpen('2026-12-22', '19:00', '', new Date('2026-12-22T10:14:00.000Z')), false)
  assert.equal(coachAttendanceWindowOpen('2026-12-22', '19:00', '', new Date('2026-12-22T15:59:00.000Z')), true)
  assert.equal(coachAttendanceWindowOpen('2026-12-22', '19:00', '', new Date('2026-12-22T16:00:00.000Z')), false)
  assert.equal(coachDutyWindow('2026-12-22', '19:00', new Date('2026-12-21T15:50:00.000Z')).phase, 'upcoming')
})

test('教練點名與本人簽到的伺服器都改用新的時間窗', () => {
  const attendanceRoute = readFileSync(new URL('../app/api/coach/attendance/route.ts', import.meta.url), 'utf8')
  const dutyRoute = readFileSync(new URL('../app/api/coach/session-duty/route.ts', import.meta.url), 'utf8')
  const attendanceUi = readFileSync(new URL('../app/coach/attendance/CoachAttendanceClient.tsx', import.meta.url), 'utf8')
  const dutyUi = readFileSync(new URL('../components/coach/CoachDutyDetails.tsx', import.meta.url), 'utf8')

  assert.match(attendanceRoute, /coachAttendanceWindowOpen/)
  assert.match(attendanceRoute, /COACH_ATTENDANCE_WINDOW_MESSAGE/)
  assert.match(attendanceRoute, /includesEveryOperatingClass/)
  assert.match(dutyRoute, /COACH_CHECKIN_WINDOW_MESSAGE/)
  assert.doesNotMatch(dutyRoute, /課前 15 分鐘至開課後 15 分鐘/)
  assert.match(attendanceUi, /課前 45 分鐘至當天 24:00/)
  assert.match(dutyUi, /至當天 24:00/)
  assert.match(dutyUi, /補簽/)
})
