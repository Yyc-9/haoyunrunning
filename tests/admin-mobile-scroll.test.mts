import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const styles = readFileSync(new URL('../components/admin/admin-mobile-dashboard.css', import.meta.url), 'utf8')
const viewport = readFileSync(new URL('../components/admin/use-admin-visual-viewport.ts', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('../app/admin/AdminDashboardClient.tsx', import.meta.url), 'utf8')
const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8')
const footer = readFileSync(new URL('../components/Footer.tsx', import.meta.url), 'utf8')

const mobileShell = styles.slice(styles.indexOf('@media (max-width: 767px)'), styles.indexOf('@media (min-width: 768px)'))

test('手機後台用可見視窗高度填滿，並只在這個殼層隱藏公開頁尾', () => {
  assert.match(mobileShell, /body:has\(\.admin-shell\) \.site-footer \{ display: none; \}/)
  assert.match(mobileShell, /--admin-visual-height, 100svh/)
  assert.match(mobileShell, /position: fixed;/)
  assert.doesNotMatch(mobileShell, /height: 100dvh/)
  assert.match(styles, /\.admin-mobile-content \{[^}]*min-height: 0;[^}]*flex: 1 1 0%;[^}]*overflow-y: auto;/s)
  assert.equal(styles.includes('.site-footer { display: none; }'), true)
  assert.equal(styles.indexOf('.site-footer { display: none; }') > styles.indexOf('@media (max-width: 767px)'), true)
  assert.equal(styles.indexOf('.site-footer { display: none; }') < styles.indexOf('@media (min-width: 768px)'), true)
})

test('可見視窗高度只在手機管理員後台寫入，公開頁尾仍留在版面', () => {
  assert.match(viewport, /window\.visualViewport/)
  assert.match(viewport, /--admin-visual-height/)
  assert.match(viewport, /max-width: 767px/)
  assert.match(dashboard, /useAdminVisualViewport\(\)/)
  assert.match(layout, /<Footer \/>/)
  assert.match(footer, /className="site-footer/)
  assert.match(footer, /footerDescription/)
})
