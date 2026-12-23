import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'

import { CLASS_SESSION_PLAN_ENABLED, STUDENT_GPS_CHECKIN_ENABLED } from '../lib/class-session-features.ts'
import { SHOW_COACH_COMPENSATION_UI } from '../lib/coach-compensation-display.ts'
import { pointGifts } from '../lib/student-medals.ts'

const require = createRequire(import.meta.url)
const ts = require('typescript')

function load(path: string, modules: Record<string, unknown> = {}) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, {
    exports,
    require: (name: string) => modules[name],
  })
  return exports
}

const preview = load('../lib/student-gps-points-preview.ts', {
  './attendance-mark': load('../lib/attendance-mark.ts'),
  './achievement-catalog': load('../lib/achievement-catalog.ts'),
  './student-checkin': load('../lib/student-checkin.ts'),
  './student-medals': load('../lib/student-medals.ts'),
}) as typeof import('../lib/student-gps-points-preview')

const session = {
  enrollmentId: 'preview-enrollment',
  courseSeasonCourseId: 'preview-course',
  sessionDate: '2026-12-23',
}

test('預覽 GPS 打卡同一堂只給一次 1 積分，且不解鎖課表', () => {
  const first = preview.previewAwardGpsCheckin({
    checkins: [],
    next: session,
    sessionDate: session.sessionDate,
    startTime: '19:00',
    now: new Date('2026-12-23T19:00:00+08:00'),
    latitude: 25.033,
    longitude: 121.5654,
  })
  assert.equal(first.ok, true)
  assert.equal(first.awarded, preview.PREVIEW_GPS_CHECKIN_POINTS)
  assert.equal(preview.previewGpsPoints(first.checkins), 1)

  const repeat = preview.previewAwardGpsCheckin({
    checkins: first.checkins,
    next: session,
    sessionDate: session.sessionDate,
    startTime: '19:00',
    now: new Date('2026-12-23T19:05:00+08:00'),
    latitude: 25.033,
    longitude: 121.5654,
  })
  assert.equal(repeat.awarded, 0)
  assert.equal(preview.previewGpsPoints(repeat.checkins), 1)
  assert.equal(preview.previewClassPlanUnlockedByGps(), false)
  assert.equal(JSON.stringify(preview.previewAvailablePoints({ checkins: first.checkins })), JSON.stringify({
    earned: 61,
    spent: 0,
    available: 61,
    gpsPoints: 1,
  }))
})

test('預覽沿用課前課後十五分鐘與有效 GPS，失敗不加分', () => {
  const closed = preview.previewAwardGpsCheckin({
    checkins: [],
    next: session,
    sessionDate: session.sessionDate,
    startTime: '19:00',
    now: new Date('2026-12-23T18:44:59+08:00'),
    latitude: 25.033,
    longitude: 121.5654,
  })
  assert.equal(closed.ok, false)
  assert.equal(closed.awarded, 0)

  const badGps = preview.previewAwardGpsCheckin({
    checkins: [],
    next: session,
    sessionDate: session.sessionDate,
    startTime: '19:00',
    now: new Date('2026-12-23T19:00:00+08:00'),
    latitude: '',
    longitude: '',
  })
  assert.equal(badGps.ok, false)
  assert.match(badGps.message, /手動/)
})

test('預覽兌換門檻改為 90、500、1000，正式目錄維持 20、40、80', () => {
  assert.equal(JSON.stringify(preview.previewPointGifts.map((gift) => [gift.slug, gift.cost])), JSON.stringify([
    ['sticker', 90],
    ['gel', 500],
    ['towel', 1000],
  ]))
  assert.equal(JSON.stringify(pointGifts.map((gift) => [gift.slug, gift.cost])), JSON.stringify([
    ['sticker', 20],
    ['gel', 40],
    ['towel', 80],
  ]))
  assert.equal(JSON.stringify(preview.livePointGiftCosts.map((gift) => gift.cost)), JSON.stringify([20, 40, 80]))
})

test('預覽頁不改正式開關，也不寫入打卡或積分', () => {
  assert.equal(CLASS_SESSION_PLAN_ENABLED, false)
  assert.equal(STUDENT_GPS_CHECKIN_ENABLED, false)
  assert.equal(SHOW_COACH_COMPENSATION_UI, false)

  const page = readFileSync(new URL('../app/preview/student-gps-points/StudentGpsPointsPreviewClient.tsx', import.meta.url), 'utf8')
  const liveShop = readFileSync(new URL('../components/PointShopPanel.tsx', import.meta.url), 'utf8')
  const livePoints = readFileSync(new URL('../app/api/student/points/route.ts', import.meta.url), 'utf8')
  const migration = readFileSync(new URL('../supabase/migrations/20261223120000_student_gps_checkin_points.sql', import.meta.url), 'utf8')

  assert.match(page, /previewPointGifts/)
  assert.match(page, /90 分、能量膠 500 分、毛巾 1000 分/)
  assert.match(page, /GPS 打卡不會打開當天課表/)
  assert.match(page, /沒有開課前上傳或發送課表/)
  assert.doesNotMatch(page, /supabaseAdmin|from\('student_course_checkins'\)|from\('point_redemptions'\)/)
  assert.match(liveShop, /pointGifts/)
  assert.doesNotMatch(liveShop, /previewPointGifts/)
  assert.match(livePoints, /pointsFromMedals/)
  assert.doesNotMatch(livePoints, /student_gps_checkin_points/)
  assert.match(migration, /Do not apply this migration/)
  assert.match(migration, /student_gps_checkin_points/)
})
