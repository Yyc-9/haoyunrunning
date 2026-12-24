import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { SHOW_COACH_COMPENSATION_UI } from '../lib/coach-compensation-display.ts'
import { CLASS_SESSION_PLAN_ENABLED, STUDENT_GPS_CHECKIN_ENABLED } from '../lib/class-session-features.ts'

const dutyPanel = readFileSync(new URL('../app/coach/attendance/CoachDutyPanel.tsx', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('../app/coach/CoachDashboardClient.tsx', import.meta.url), 'utf8')
const previewPage = readFileSync(new URL('../app/preview/coach-calendar-workbench/CoachCalendarWorkbenchPreviewClient.tsx', import.meta.url), 'utf8')
const details = readFileSync(new URL('../components/coach/CoachDutyDetails.tsx', import.meta.url), 'utf8')

test('live coach workbench uses the calendar-only layout with real duty data', () => {
  assert.match(dashboard, /<CoachDutyPanel preview=\{preview\?\.duty\} \/>/)
  assert.doesNotMatch(dashboard, /previewDutyItems|coach-q4-checkin-preview/)
  assert.match(dutyPanel, /const calendarOnlyLayout = true/)
  assert.match(dutyPanel, /const previewLayout = true/)
  assert.doesNotMatch(dutyPanel, /Boolean\(preview && calendarOnly\)/)
  assert.match(dutyPanel, /fetch\('\/api\/coach\/session-duty'/)
  assert.match(dutyPanel, /calendarOnlyLayout \? null : \(/)
  assert.match(dutyPanel, /\{previewLayout \? null : \(/)
  assert.match(dutyPanel, /點有課的日期，即可完成本人簽到、隔天補簽，以及同一堂的學生點名。/)
})

test('calendar-only copy no longer points at the removed agenda list', () => {
  assert.match(dutyPanel, /\['一', '二', '三', '四', '五', '六', '日'\]/)
  assert.match(dutyPanel, /calendarOnlyLayout \? 'p-2 md:overflow-x-auto md:p-5' : 'overflow-x-auto p-3 sm:p-5'/)
  assert.match(dutyPanel, /calendarOnlyLayout \? 'md:min-w-\[620px\]' : 'min-w-\[620px\]'/)
  assert.match(dutyPanel, /第四季/)
  assert.match(previewPage, /previewRollCallBase="\/preview\/coach-q4-checkin\/roll-call"/)
})

test('calendar dialog keeps self check-in, makeup, and production roll call', () => {
  assert.match(dutyPanel, /rollCallHref=\{calendarOnlyLayout && \(previewAdmin \|\| selectedItem\.canViewRollCall\) \? rollCallHref\(selectedItem\) : undefined\}/)
  assert.match(dutyPanel, /const base = preview \? \(previewRollCallBase \|\| '\/preview\/coach-checkin-roll-call'\) : '\/coach\/attendance'/)
  assert.match(dutyPanel, /router\.push\(rollCallHref\(item\)\)/)
  assert.match(dutyPanel, /if \(item && !item\.managedByAdmin\) router\.push\(rollCallHref\(item\)\)/)
  assert.match(details, /rollCallHref \?/)
  assert.match(details, /進入點名/)
  assert.match(details, /CoachGpsCheckIn/)
  assert.match(dutyPanel, /data-testid="coach-makeup-rate"/)
  assert.match(dutyPanel, /待回覆代班/)
  assert.match(dutyPanel, /其他教練今天的課/)
})

test('live coach workbench keeps other coaches’ classes below the calendar', () => {
  assert.match(dashboard, /<CoachDutyPanel preview=\{preview\?\.duty\} \/>/)
  assert.doesNotMatch(dashboard, /hideOtherCoachClasses|previewWorkbenchLayout|previewViewerIsAdmin/)
  assert.match(dutyPanel, /const hideOversight = Boolean\(preview && hideOtherCoachClasses\)/)
  assert.match(dutyPanel, /\{previewLayout \? null : oversightBlock\}/)
  assert.match(dutyPanel, /\{previewLayout \? oversightBlock : null\}/)
  assert.match(dutyPanel, /非本班教練不能查看這班點名/)
  assert.match(dutyPanel, /previewAdmin \|\| session\.items\.some\(\(item\) => item\.canViewRollCall\)/)
  assert.match(previewPage, /其他教練今天的課/)
  assert.doesNotMatch(previewPage, /hideOtherCoachClasses/)
  assert.match(previewPage, /view=admin/)
})

test('live coach workbench moves makeup rate and substitute below the calendar and hides the duty header', () => {
  assert.match(dutyPanel, /const previewLayout = true/)
  assert.match(dutyPanel, /\{previewLayout \? null : makeupRateBlock\}/)
  assert.match(dutyPanel, /\{previewLayout \? makeupRateBlock : null\}/)
  assert.match(dutyPanel, /\{previewLayout \? substituteBlock : null\}/)
  assert.match(dutyPanel, /\{previewLayout \? null : \(/)
  const order = dutyPanel.slice(dutyPanel.indexOf('{previewLayout ? oversightBlock : null}'))
  assert.ok(order.indexOf('oversightBlock') < order.indexOf('makeupRateBlock'))
  assert.ok(order.indexOf('makeupRateBlock') < order.indexOf('substituteBlock'))
})

test('compensation and cancelled class features stay off', () => {
  assert.equal(SHOW_COACH_COMPENSATION_UI, false)
  assert.equal(CLASS_SESSION_PLAN_ENABLED, false)
  assert.equal(STUDENT_GPS_CHECKIN_ENABLED, true)
})
