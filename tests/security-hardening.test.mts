import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import robots from '../app/robots.ts'
import { contentSecurityPolicy } from '../lib/content-security-policy.ts'
import {
  createPreviewAccessCookie,
  previewRoutesRequireAdmin,
  safePreviewNextPath,
  verifyPreviewAccessCookie,
} from '../lib/preview-access.ts'
import { legacyPaymentDisplay } from '../lib/payment-display.ts'

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('正式環境預覽路由只在 production 要求管理員權限', () => {
  assert.equal(previewRoutesRequireAdmin('production'), true)
  assert.equal(previewRoutesRequireAdmin('preview'), false)
  assert.equal(previewRoutesRequireAdmin('development'), false)
  assert.equal(previewRoutesRequireAdmin(undefined), false)
})

test('預覽回跳路徑只接受站內 /preview/ 頁面', () => {
  assert.equal(safePreviewNextPath('/preview/payment-info'), '/preview/payment-info')
  assert.equal(safePreviewNextPath('/preview/locked'), '/')
  assert.equal(safePreviewNextPath('https://evil.example/preview/payment-info'), '/')
  assert.equal(safePreviewNextPath('//evil.example'), '/')
  assert.equal(safePreviewNextPath('/admin'), '/')
})

test('預覽管理員 cookie 可簽署並拒絕竄改或過期內容', async () => {
  const previous = process.env.ORDER_ACCESS_SECRET
  process.env.ORDER_ACCESS_SECRET = 'preview-access-test-secret'
  try {
    const cookie = await createPreviewAccessCookie('admin-user', 1_700_000_000_000)
    assert.equal(await verifyPreviewAccessCookie(cookie, 1_700_000_000_000), true)
    assert.equal(await verifyPreviewAccessCookie(`${cookie}x`, 1_700_000_000_000), false)
    assert.equal(await verifyPreviewAccessCookie(cookie, 1_700_000_000_000 + 9 * 60 * 60 * 1000), false)
  } finally {
    if (previous === undefined) delete process.env.ORDER_ACCESS_SECRET
    else process.env.ORDER_ACCESS_SECRET = previous
  }
})

test('robots.txt 不允許索引預覽頁', () => {
  const config = robots()
  const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules
  assert.ok(rules?.disallow)
  const disallow = Array.isArray(rules.disallow) ? rules.disallow : [rules.disallow]
  assert.ok(disallow.includes('/preview/'))
})

test('內容安全策略改為強制執行，並保留既有腳本、樣式、圖片、YouTube、分析與 Supabase 來源', () => {
  const nextConfig = source('next.config.ts')
  assert.match(nextConfig, /key: 'Content-Security-Policy'/)
  assert.doesNotMatch(nextConfig, /Content-Security-Policy-Report-Only/)
  for (const directive of [
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://*.supabase.co https://lh3.googleusercontent.com",
    'https://www.youtube.com https://www.youtube-nocookie.com',
    'https://*.supabase.co wss://*.supabase.co',
    'https://vitals.vercel-insights.com',
  ]) {
    assert.match(contentSecurityPolicy, new RegExp(directive.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
})

test('匯款預覽頁不使用正式收款帳號', () => {
  const preview = source('app/preview/payment-info/PaymentInfoPreviewClient.tsx')
  assert.doesNotMatch(preview, /legacyPaymentDisplay/)
  assert.doesNotMatch(preview, new RegExp(legacyPaymentDisplay.accountNumber))
  assert.match(preview, /000000000000/)
})

test('商店匯款資料呼叫端會帶登入權杖與結帳流程參數', () => {
  const caller = source('components/ShopPaymentInfo.tsx')
  assert.match(caller, /\/api\/shop\/payment-info\?format=json&flow=checkout/)
  assert.match(caller, /Authorization: `Bearer \$\{session\.access_token\}`/)
  assert.match(source('middleware.ts'), /previewRoutesRequireAdmin/)
})
