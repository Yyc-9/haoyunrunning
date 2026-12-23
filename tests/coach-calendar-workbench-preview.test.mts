import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { SHOW_COACH_COMPENSATION_UI } from '../lib/coach-compensation-display.ts'
import { CLASS_SESSION_PLAN_ENABLED, STUDENT_GPS_CHECKIN_ENABLED } from '../lib/class-session-features.ts'

const dutyPanel = readFileSync(new URL('../app/coach/attendance/CoachDutyPanel.tsx', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('../app/coach/CoachDashboardClient.tsx', import.meta.url), 'utf8')
const previewPage = readFileSync(new URL('../app/preview/coach-calendar-workbench/CoachCalendarWorkbenchPreviewClient.tsx', import.meta.url), 'utf8')
const details = readFileSync(new URL('../components/coach/CoachDutyDetails.tsx', import.meta.url), 'utf8')

test('calendar-only workbench stays on the preview path and leaves production coach page unchanged', () => {
  assert.match(previewPage, /calendarOnly/)
  assert.match(previewPage, /previewRollCallBase="\/preview\/coach-q4-checkin\/roll-call"/)
  assert.doesNotMatch(dashboard, /calendarOnly/)
  assert.match(dashboard, /<CoachDutyPanel preview=\{preview\?\.duty\} \/>/)
  assert.match(dutyPanel, /const calendarOnlyLayout = Boolean\(preview && calendarOnly\)/)
  assert.match(dutyPanel, /calendarOnlyLayout \? null : \(/)
  assert.match(dutyPanel, /data-testid="coach-agenda"/)
  assert.match(dutyPanel, /今日／近期/)
})

test('preview calendar copy no longer points at the removed agenda list', () => {
  assert.match(dutyPanel, /點有課的日期，即可完成本人簽到、隔天補簽，以及同一堂的學生點名。/)
  assert.match(dutyPanel, /日曆是補充入口；今天與近期課程已先列在上方。/)
  assert.match(dutyPanel, /\['一', '二', '三', '四', '五', '六', '日'\]/)
  assert.match(dutyPanel, /calendarOnlyLayout \? 'p-2 md:overflow-x-auto md:p-5' : 'overflow-x-auto p-3 sm:p-5'/)
  assert.match(dutyPanel, /calendarOnlyLayout \? 'md:min-w-\[620px\]' : 'min-w-\[620px\]'/)
})

test('preview calendar dialog keeps self check-in, makeup, and student roll call', () => {
  assert.match(dutyPanel, /rollCallHref=\{calendarOnlyLayout \? rollCallHref\(selectedItem\) : undefined\}/)
  assert.match(dutyPanel, /router\.push\(rollCallHref\(item\)\)/)
  assert.match(details, /rollCallHref \?/)
  assert.match(details, /進入點名/)
  assert.match(details, /CoachGpsCheckIn/)
  assert.match(dutyPanel, /data-testid="coach-makeup-rate"/)
  assert.match(dutyPanel, /待回覆代班/)
  assert.match(dutyPanel, /其他教練今天的課/)
})

test('compensation and cancelled class features stay off', () => {
  assert.equal(SHOW_COACH_COMPENSATION_UI, false)
  assert.equal(CLASS_SESSION_PLAN_ENABLED, false)
  assert.equal(STUDENT_GPS_CHECKIN_ENABLED, false)
})
