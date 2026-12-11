import test from 'node:test'
import assert from 'node:assert/strict'
import { studentCheckinOpen, attendanceVerification, studentOfficialAttendanceRate, validStudentGpsFix } from '../lib/student-checkin.ts'

test('正式學員簽到只在課前後15分鐘且需有效時間', () => {
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T18:44:59+08:00')),false)
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T18:45:00+08:00')),true)
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T19:15:00+08:00')),true)
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T19:15:01+08:00')),false)
  assert.equal(studentCheckinOpen('2026-09-18','',new Date()),false)
})
test('學員自打卡只解鎖課表，官方到課只認教練代打', () => {
  assert.equal(attendanceVerification(true,'present'),'官方到課（教練代打）')
  assert.equal(attendanceVerification(true),'已自行打卡，只解鎖今天的訓練計劃，不算官方到課')
  assert.equal(attendanceVerification(false,'present'),'官方到課（教練代打，學員未自行打卡）')
  assert.equal(attendanceVerification(true,'excused'),'官方紀錄：請假')
  assert.equal(attendanceVerification(false),'尚未有官方到課紀錄')
  const rate = studentOfficialAttendanceRate(['present', 'excused', 'unmarked', 'deducted'])
  assert.equal(rate.present, 1)
  assert.equal(rate.marked, 3)
  assert.equal(rate.rate, 1 / 3)
  assert.equal(studentOfficialAttendanceRate(['unmarked']).rate, null)
})

test('沒有有效 GPS 座標就不能當成打卡', () => {
  assert.equal(validStudentGpsFix(24.8, 120.97), true)
  assert.equal(validStudentGpsFix('24.8', '120.97'), true)
  assert.equal(validStudentGpsFix(91, 0), false)
  assert.equal(validStudentGpsFix(Number.NaN, 121), false)
  assert.equal(validStudentGpsFix(null, null), false)
  assert.equal(validStudentGpsFix('', ''), false)
})
