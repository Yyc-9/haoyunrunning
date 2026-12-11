import assert from 'node:assert/strict'
import test from 'node:test'

import { describeSessionPlanAccess } from '../lib/class-session-plan.ts'

const start = new Date('2026-12-11T19:00:00+08:00')
const oneHourBefore = new Date(start.getTime() - 60 * 60 * 1000)
const beforeWindow = new Date(oneHourBefore.getTime() - 1)

test('提前發布後，開課前 1 小時學員才可能看到', () => {
  const hidden = describeSessionPlanAccess({
    publishedAt: '2026-12-10T01:00:00.000Z',
    sessionStart: start,
    now: beforeWindow,
    gps: 'success',
  })
  assert.equal(hidden.studentVisible, false)
  assert.equal(hidden.reminderDue, false)
  assert.equal(hidden.title, '已發布，尚未到學員可見時間')

  const waitingForGps = describeSessionPlanAccess({
    publishedAt: '2026-12-10T01:00:00.000Z',
    sessionStart: start,
    now: oneHourBefore,
    gps: 'idle',
  })
  assert.equal(waitingForGps.studentVisible, false)
  assert.equal(waitingForGps.reminderDue, false)
  assert.equal(waitingForGps.manualCheckIn, false)
})

test('開課前 1 小時仍未發布就提醒教練，學員看不到內容', () => {
  const due = describeSessionPlanAccess({
    publishedAt: null,
    sessionStart: start,
    now: oneHourBefore,
    gps: 'idle',
  })
  assert.equal(due.reminderDue, true)
  assert.equal(due.studentVisible, false)
  assert.match(due.detail, /請先發布/)

  const early = describeSessionPlanAccess({
    publishedAt: null,
    sessionStart: start,
    now: beforeWindow,
    gps: 'idle',
  })
  assert.equal(early.reminderDue, false)
})

test('GPS 成功立即解鎖，失敗沒有手動打卡', () => {
  const unlocked = describeSessionPlanAccess({
    publishedAt: '2026-12-11T08:00:00.000Z',
    sessionStart: start,
    now: oneHourBefore,
    gps: 'success',
  })
  assert.equal(unlocked.studentVisible, true)
  assert.match(unlocked.detail, /不算官方到課/)

  const failed = describeSessionPlanAccess({
    publishedAt: '2026-12-11T08:00:00.000Z',
    sessionStart: start,
    now: oneHourBefore,
    gps: 'failed',
  })
  assert.equal(failed.studentVisible, false)
  assert.equal(failed.manualCheckIn, false)
  assert.match(failed.detail, /口頭詢問其他學員/)
  assert.doesNotMatch(failed.detail, /手動打卡按鈕|我已到場/)
})
