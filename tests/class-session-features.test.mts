import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { CLASS_SESSION_PLAN_ENABLED, STUDENT_GPS_CHECKIN_ENABLED } from '../lib/class-session-features.ts'

test('課堂課表維持關閉，學生 GPS 打卡改為拿積分', () => {
  assert.equal(CLASS_SESSION_PLAN_ENABLED, false)
  assert.equal(STUDENT_GPS_CHECKIN_ENABLED, true)

  const coachDuty = readFileSync(new URL('../app/coach/attendance/CoachDutyPanel.tsx', import.meta.url), 'utf8')
  const studentHome = readFileSync(new URL('../components/StudentClassHome.tsx', import.meta.url), 'utf8')
  const studentPanel = readFileSync(new URL('../components/StudentAttendancePanel.tsx', import.meta.url), 'utf8')
  const studentCheckinApi = readFileSync(new URL('../app/api/student/attendance/route.ts', import.meta.url), 'utf8')
  const classPlanApi = readFileSync(new URL('../app/api/coach/class-plans/route.ts', import.meta.url), 'utf8')

  assert.match(coachDuty, /CLASS_SESSION_PLAN_ENABLED \? <ClassSessionPlanNotice/)
  assert.match(studentHome, /STUDENT_GPS_CHECKIN_ENABLED \? <div/)
  assert.match(studentHome, /CLASS_SESSION_PLAN_ENABLED \? <div/)
  assert.match(studentPanel, /STUDENT_GPS_CHECKIN_ENABLED && !row\.makeup/)
  assert.match(studentCheckinApi, /if \(!STUDENT_GPS_CHECKIN_ENABLED\)/)
  assert.match(classPlanApi, /if \(!CLASS_SESSION_PLAN_ENABLED\)/)
  const dutyPanel = readFileSync(new URL('../app/coach/attendance/CoachDutyPanel.tsx', import.meta.url), 'utf8')
  assert.match(dutyPanel, /router\.push\(rollCallHref\(item\)\)/)
  assert.match(dutyPanel, /data-testid="coach-makeup-rate"/)
})
