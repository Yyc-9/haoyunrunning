import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { displayTaipeiSpelling } from '../lib/taipei-display.ts'

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('團練說明刪除兩段補充，保留三步驟與 Instagram 連結', () => {
  const page = source('app/group-signup/GroupSignupPageClient.tsx')
  assert.match(page, /已加入 LINE 大家庭的學員/)
  assert.match(page, /好運官方Instagram/)
  assert.doesNotMatch(page, /團練報名與人數統計/)
  assert.doesNotMatch(page, /週末團練是免費活動/)
})

test('頁腳四個欄目標題改成文件寫法，連結文字不變', () => {
  const footer = source('components/Footer.tsx')
  assert.match(footer, /title: '加入好運'/)
  assert.match(footer, /title: '關於好運'/)
  assert.match(footer, /title: '聯絡我們'/)
  assert.match(footer, /title: '服務與規範'/)
  assert.match(footer, /name: '訓練課程'/)
  assert.match(footer, /name: '團練說明'/)
  assert.match(footer, /name: '隱私權政策'/)
  assert.doesNotMatch(footer, /title: '參加好運'/)
  assert.doesNotMatch(footer, /title: '法律與政策'/)
})

test('顯示層只把台北改成臺北', () => {
  assert.equal(displayTaipeiSpelling('週二台北 PB班 · 台北市 · 台大田徑場 · 竹北'), '週二臺北 PB班 · 臺北市 · 台大田徑場 · 竹北')
})
