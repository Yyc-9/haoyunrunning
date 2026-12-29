import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { readGlobalsCss } from './read-globals-css.mts'
import { readAdminApiSource } from './read-admin-api.mts'

const adminClient = readFileSync(new URL('../app/admin/AdminDashboardClient.tsx', import.meta.url), 'utf8')
const adminRoute = readAdminApiSource()
const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8')
const mobile = readFileSync(new URL('../components/admin/AdminMobileDashboard.tsx', import.meta.url), 'utf8')
const navigation = readFileSync(new URL('../components/Navigation.tsx', import.meta.url), 'utf8')
const coachPanel = readFileSync(new URL('../app/coach/attendance/CoachDutyPanel.tsx', import.meta.url), 'utf8')
const agenda = readFileSync(new URL('../lib/coach-duty-sessions.ts', import.meta.url), 'utf8')
const footer = readFileSync(new URL('../components/Footer.tsx', import.meta.url), 'utf8')
const styles = readGlobalsCss()
const adminStyles = readFileSync(new URL('../components/admin/admin-mobile-dashboard.css', import.meta.url), 'utf8')
const vercel = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')

test('admin first paint uses the overview request and does not block on the full lists', () => {
  assert.match(adminRoute, /scope'\) === 'overview'\) return getAdminOverview/)
  assert.match(adminClient, /\/api\/admin\?scope=overview/)
  assert.match(adminClient, /\/api\/admin\?scope=lists/)
  assert.ok(adminClient.indexOf('/api/admin?scope=overview') < adminClient.indexOf('/api/admin?scope=lists'))
  assert.match(adminClient, /if \(isLoading && !data\)/)
  assert.match(layout, /admin-owner/)
  assert.match(layout, /ownerOk\|\|legacy/)
  assert.match(vercel, /app\/api\/account\/me\/route\.ts/)
  assert.match(vercel, /"syd1"/)
})

test('the phone admin house goes home and the public menu stays a menu', () => {
  assert.match(mobile, /aria-label="返回首頁"/)
  assert.match(mobile, /<Home /)
  assert.match(mobile, /\['more', '更多', Menu\]/)
  assert.match(navigation, /aria-label=\{isMenuOpen \? '關閉選單' : '開啟選單'\}/)
  assert.match(navigation, /<Menu className="h-5 w-5" \/>/)
})

test('coach workbench keeps calendar-only layout and still groups upcoming sessions', () => {
  assert.match(coachPanel, /const calendarOnlyLayout = true/)
  assert.match(coachPanel, /const previewLayout = true/)
  assert.match(agenda, /return upcomingSessions\.slice\(0, 1\)/)
})

test('public footer columns align and the phone admin shell still hides that footer', () => {
  assert.match(footer, /className="site-footer/)
  assert.match(footer, /site-footer-links/)
  assert.match(footer, /footerDescription/)
  assert.match(styles, /\.site-footer-links \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/s)
  assert.doesNotMatch(styles, /grid-template-columns: 5em/)
  const mobileShell = adminStyles.slice(adminStyles.indexOf('@media (max-width: 767px)'), adminStyles.indexOf('@media (min-width: 768px)'))
  assert.match(mobileShell, /body:has\(\.admin-shell\) \.site-footer \{ display: none; \}/)
})
