import test from 'node:test'
import assert from 'node:assert/strict'
import { studentCheckinOpen, attendanceVerification } from '../lib/student-checkin.ts'

test('正式學員簽到只在課前後15分鐘且需有效時間', () => {
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T18:44:59+08:00')),false)
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T18:45:00+08:00')),true)
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T19:15:00+08:00')),true)
  assert.equal(studentCheckinOpen('2026-09-18','19:00',new Date('2026-09-18T19:15:01+08:00')),false)
  assert.equal(studentCheckinOpen('2026-09-18','',new Date()),false)
})
test('學員打卡成功後，畫面寫 GPS 積分且不算正式到課', () => {
  assert.equal(attendanceVerification(true,'present'),'學員已 GPS 打卡，教練已點名到課')
  assert.equal(attendanceVerification(true),'已 GPS 打卡，取得 1 積分')
  assert.equal(attendanceVerification(false,'present'),'教練代打，計入到課率')
  assert.equal(attendanceVerification(true,'excused'),'學員已 GPS 打卡，教練點名不是到課')
  assert.equal(attendanceVerification(false),'尚未 GPS 打卡。正式到課仍由教練點名')
})
