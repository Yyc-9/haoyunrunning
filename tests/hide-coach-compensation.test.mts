import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { SHOW_COACH_COMPENSATION_UI, coachDutyItemForDisplay } from '../lib/coach-compensation-display.ts'

const adminDuty = readFileSync(new URL('../components/admin/AdminCoachDuty.tsx', import.meta.url), 'utf8')
const adminRoute = readFileSync(new URL('../app/api/admin/coach-duty/route.ts', import.meta.url), 'utf8')
const coachRoute = readFileSync(new URL('../app/api/coach/session-duty/route.ts', import.meta.url), 'utf8')
const dutyLoader = readFileSync(new URL('../lib/coach-session-duty.ts', import.meta.url), 'utf8')
const acceptance = readFileSync(new URL('../components/AcceptanceTestCheckin.tsx', import.meta.url), 'utf8')
const preview = readFileSync(new URL('../app/preview/coach-attendance/CoachAttendancePreviewClient.tsx', import.meta.url), 'utf8')

test('compensation display stays off while duty calculation still records pending rates', () => {
  assert.equal(SHOW_COACH_COMPENSATION_UI, false)
  assert.match(dutyLoader, /salaryStatus: 'pending_rate'/)
  assert.match(dutyLoader, /salaryStatusLabel: '待設定課酬'/)
  const visible = coachDutyItemForDisplay({
    id: 'duty-1',
    salaryStatus: 'pending_rate',
    salaryStatusLabel: '待設定課酬',
  })
  assert.equal('salaryStatus' in visible, false)
  assert.equal('salaryStatusLabel' in visible, false)
  assert.equal(visible.id, 'duty-1')
})

test('admin and coach duty screens do not render compensation labels while the switch is off', () => {
  assert.match(adminDuty, /SHOW_COACH_COMPENSATION_UI/)
  assert.match(adminDuty, /SHOW_COACH_COMPENSATION_UI \? <span className="text-xs font-bold text-violet-700">\{item\.salaryStatusLabel\}<\/span> : null/)
  assert.match(adminDuty, /SHOW_COACH_COMPENSATION_UI \? <p className="mt-4 rounded-lg bg-violet-50/)
  assert.match(adminDuty, /SHOW_COACH_COMPENSATION_UI \? <p><span className="block text-apple-gray-400">薪資狀態<\/span>/)
  assert.doesNotMatch(acceptance, /課酬/)
  assert.match(adminRoute, /coachDutyItemsForDisplay/)
  assert.match(coachRoute, /coachDutyItemsForDisplay/)
  assert.match(preview, /AdminCoachDuty/)
})
