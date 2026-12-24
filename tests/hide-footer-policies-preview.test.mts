import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { hideFooterPoliciesPreview } from '../lib/hide-footer-policies-preview.ts'

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('正式頁腳仍保留服務與規範欄，預覽路徑才隱藏', () => {
  const footer = source('components/Footer.tsx')
  const preview = source('app/preview/hide-footer-policies/page.tsx')
  const helper = source('lib/hide-footer-policies-preview.ts')
  const styles = source('app/globals.css')

  assert.match(footer, /title: '服務與規範'/)
  assert.match(footer, /name: '隱私權政策'/)
  assert.match(footer, /href: '\/privacy'/)
  assert.match(footer, /href: '\/terms'/)
  assert.match(footer, /href: '\/refund-policy'/)
  assert.match(footer, /href: '\/invoice'/)
  assert.match(footer, /hideFooterPoliciesPreview\(pathname\)/)
  assert.match(footer, /hidePolicies \? \[\]/)
  assert.match(helper, /\/preview\/hide-footer-policies/)
  assert.match(preview, /robots: \{ index: false, follow: false \}/)
  assert.match(styles, /\.site-footer-links \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/s)
  assert.match(styles, /\.site-footer-links\.site-footer-links-three \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/s)

  assert.equal(hideFooterPoliciesPreview('/'), false)
  assert.equal(hideFooterPoliciesPreview('/privacy'), false)
  assert.equal(hideFooterPoliciesPreview('/preview/course-data'), false)
  assert.equal(hideFooterPoliciesPreview('/preview/hide-footer-policies'), true)
  assert.equal(hideFooterPoliciesPreview('/preview/hide-footer-policies/'), true)
})

test('四個規範頁面仍保留，沒有被刪除', () => {
  for (const path of ['app/privacy/page.tsx', 'app/terms/page.tsx', 'app/refund-policy/page.tsx', 'app/invoice/page.tsx']) {
    assert.equal(existsSync(new URL(`../${path}`, import.meta.url)), true)
  }
})
