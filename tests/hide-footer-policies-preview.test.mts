import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { readGlobalsCss } from './read-globals-css.mts'

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('公共頁腳不再顯示服務與規範欄，其餘三欄與三欄排版保留', () => {
  const footer = source('components/Footer.tsx')
  const styles = readGlobalsCss()
  const legal = source('components/LegalDocument.tsx')

  assert.match(footer, /title: '加入好運'/)
  assert.match(footer, /title: '關於好運'/)
  assert.match(footer, /title: '聯絡我們'/)
  assert.doesNotMatch(footer, /title: '服務與規範'/)
  assert.doesNotMatch(footer, /href: '\/privacy'/)
  assert.doesNotMatch(footer, /href: '\/terms'/)
  assert.doesNotMatch(footer, /href: '\/refund-policy'/)
  assert.doesNotMatch(footer, /href: '\/invoice'/)
  assert.match(styles, /\.site-footer-links \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/s)
  assert.doesNotMatch(styles, /\.site-footer-links \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/s)
  assert.match(legal, /href="\/privacy"/)
  assert.match(legal, /href="\/terms"/)
  assert.match(legal, /href="\/refund-policy"/)
  assert.match(legal, /href="\/invoice"/)
})

test('四個規範頁面仍保留，沒有被刪除', () => {
  for (const path of ['app/privacy/page.tsx', 'app/terms/page.tsx', 'app/refund-policy/page.tsx', 'app/invoice/page.tsx']) {
    assert.equal(existsSync(new URL(`../${path}`, import.meta.url)), true)
  }
})
