import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { CLASS_SESSION_PLAN_ENABLED, STUDENT_GPS_CHECKIN_ENABLED } from '../lib/class-session-features.ts'
import { SHOW_COACH_COMPENSATION_UI } from '../lib/coach-compensation-display.ts'
import { medalPointValue, pointsBalance, pointsFromMedals } from '../lib/achievement-catalog.ts'
import { pointGifts } from '../lib/student-medals.ts'
import { STUDENT_GPS_CHECKIN_POINTS, gpsPointsFromRows, totalStudentPoints } from '../lib/student-gps-points.ts'
import { studentCheckinOpen } from '../lib/student-checkin.ts'
import { validStudentGps } from '../lib/attendance-mark.ts'

test('正式 GPS 打卡開啟，課表與教練薪酬維持關閉', () => {
  assert.equal(STUDENT_GPS_CHECKIN_ENABLED, true)
  assert.equal(CLASS_SESSION_PLAN_ENABLED, false)
  assert.equal(SHOW_COACH_COMPENSATION_UI, false)
  assert.equal(STUDENT_GPS_CHECKIN_POINTS, 1)
  assert.equal(medalPointValue['daily-checkin'], 10)
})

test('正式積分把勳章與 GPS 打卡加總，同一堂帳本列只算 1 分', () => {
  assert.equal(gpsPointsFromRows([{ points: 1 }, { points: 1 }]), 2)
  assert.equal(totalStudentPoints(pointsFromMedals(['daily-checkin']), 1), 11)
  assert.deepEqual(pointsBalance(['daily-checkin'], 0, 2), { earned: 12, spent: 0, available: 12 })
})

test('正式打卡仍用課前課後十五分鐘與有效 GPS', () => {
  assert.equal(studentCheckinOpen('2026-12-23', '19:00', new Date('2026-12-23T18:45:00+08:00')), true)
  assert.equal(studentCheckinOpen('2026-12-23', '19:00', new Date('2026-12-23T18:44:59+08:00')), false)
  assert.equal(validStudentGps(25.03, 121.56), true)
  assert.equal(validStudentGps('', ''), false)
})

test('正式兌換門檻改為 90、500、1000，且不改寫既有兌換列', () => {
  assert.deepEqual(pointGifts.map((gift) => [gift.slug, gift.cost]), [
    ['sticker', 90],
    ['gel', 500],
    ['towel', 1000],
  ])
  const redemptionRoute = readFileSync(new URL('../app/api/student/redemptions/route.ts', import.meta.url), 'utf8')
  assert.match(redemptionRoute, /points_cost: gift\.cost/)
  assert.doesNotMatch(redemptionRoute, /update\(.*points_cost/)
})

test('正式打卡成功不再解鎖課表，也不回填舊打卡積分', () => {
  const attendance = readFileSync(new URL('../app/api/student/attendance/route.ts', import.meta.url), 'utf8')
  const studentHome = readFileSync(new URL('../components/StudentClassHome.tsx', import.meta.url), 'utf8')
  const studentPanel = readFileSync(new URL('../components/StudentAttendancePanel.tsx', import.meta.url), 'utf8')
  const pointsRoute = readFileSync(new URL('../app/api/student/points/route.ts', import.meta.url), 'utf8')
  const server = readFileSync(new URL('../lib/student-gps-points-server.ts', import.meta.url), 'utf8')
  const migration = readFileSync(new URL('../supabase/migrations/20261223120000_student_gps_checkin_points.sql', import.meta.url), 'utf8')
  const coachDuty = readFileSync(new URL('../app/coach/attendance/CoachDutyPanel.tsx', import.meta.url), 'utf8')

  assert.match(attendance, /awardStudentGpsCheckinPoint/)
  assert.match(attendance, /alreadyCheckedIn/)
  assert.match(attendance, /STUDENT_GPS_CHECKIN_SUCCESS/)
  assert.doesNotMatch(attendance, /當天課表已解鎖/)
  assert.doesNotMatch(studentHome, /當天課表已解鎖/)
  assert.doesNotMatch(studentPanel, /當天課表已解鎖/)
  assert.match(studentHome, /CLASS_SESSION_PLAN_ENABLED \? <div/)
  assert.match(pointsRoute, /gpsPointsByStudent/)
  assert.match(server, /Historical rows are not backfilled/)
  assert.match(migration, /Does not backfill historical check-ins/)
  assert.match(coachDuty, /CLASS_SESSION_PLAN_ENABLED \? <ClassSessionPlanNotice/)
  assert.match(coachDuty, /const calendarOnlyLayout = true/)
})
