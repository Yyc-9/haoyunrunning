import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { coursePolicyRules } from '../lib/course-registration-form.ts'
import { registrationEnglishCopy } from '../lib/english-registration-copy.ts'
import { shopEnglishCopy } from '../lib/english-shop-copy.ts'
import { TRANSFER_NOTE_WARNING, TRANSFER_SCREENSHOT_HINT } from '../lib/transfer-note-warning.ts'

const registrationForm = readFileSync(
  new URL('../app/courses/[slug]/register/DirectCourseRegistrationForm.tsx', import.meta.url),
  'utf8',
)
const enrollmentRoute = readFileSync(
  new URL('../app/api/course-enrollments/route.ts', import.meta.url),
  'utf8',
)
const checkoutPage = readFileSync(new URL('../app/checkout/page.tsx', import.meta.url), 'utf8')
const registrationClient = readFileSync(
  new URL('../app/courses/[slug]/register/CourseRegistrationClient.tsx', import.meta.url),
  'utf8',
)

test('課程報名的聯絡電話對新生與舊生都顯示且必填', () => {
  assert.match(registrationForm, /<FieldLabel>聯絡電話<\/FieldLabel>/)
  assert.doesNotMatch(registrationForm, /studentType === 'new' \? \(\s*<>\s*<label className="block"><FieldLabel>手機電話<\/FieldLabel>/)
  assert.match(registrationForm, /if \(!form\.phone\.trim\(\)\) \{\s*showError\('請填寫聯絡電話。'\)/)
  assert.match(registrationForm, /studentType === 'new' && \(!form\.lineId \|\| !form\.recentChallenge/)
  assert.doesNotMatch(registrationForm, /studentType === 'new' && \(!form\.phone/)
})

test('報名接口拒絕缺少電話的新生與舊生，並保存本次填寫的電話', () => {
  assert.match(enrollmentRoute, /if \(!phone\) \{\s*return NextResponse\.json\(\{ error: '請填寫聯絡電話。' \}, \{ status: 400 \}\)/)
  assert.doesNotMatch(enrollmentRoute, /studentType === 'new' &&\s*\(!phone \|\|/)
  assert.match(enrollmentRoute, /phone,/)
  assert.doesNotMatch(enrollmentRoute, /phone \|\| cleanText\(profile\?\.phone/)
  assert.match(enrollmentRoute, /from\('profiles'\)\.update\(\{ phone \}\)\.eq\('id', user\.id\)/)
})

test('課程報名與商店結帳都顯示醒目的匯款備註警告', () => {
  assert.equal(
    TRANSFER_NOTE_WARNING,
    '中國信託會因備註文字遮蔽後五碼，導致無法查核帳款，請不要填寫備註文字，備註請保持空白。',
  )
  assert.equal(TRANSFER_SCREENSHOT_HINT, '請保留轉帳截圖以利後續查詢。')
  for (const source of [registrationForm, checkoutPage, registrationClient]) {
    assert.match(source, /TransferNoteWarning/)
    assert.doesNotMatch(source, /匯款備註請保持空白，並保留轉帳截圖以利後續查詢。/)
  }
  assert.match(checkoutPage, /網站只記錄轉出帳號後五碼，不會要求網銀密碼或完整付款帳號。/)
})

test('聯絡電話與匯款備註警告都有英文翻譯', () => {
  assert.equal(registrationEnglishCopy['聯絡電話'], 'Contact phone')
  assert.equal(registrationEnglishCopy['請填寫聯絡電話。'], 'Enter a contact phone number.')
  assert.match(registrationEnglishCopy[TRANSFER_NOTE_WARNING], /CTBC Bank masks the last five digits/)
  assert.equal(registrationEnglishCopy[TRANSFER_SCREENSHOT_HINT], 'Keep a screenshot of your transfer for future enquiries.')
  assert.match(shopEnglishCopy[TRANSFER_NOTE_WARNING], /CTBC Bank masks the last five digits/)
  assert.equal(shopEnglishCopy[TRANSFER_SCREENSHOT_HINT], 'Keep a screenshot of your transfer for future enquiries.')
})

test('課程規範第11條保留無傷停機制後的逗號', () => {
  assert.equal(
    coursePolicyRules[10],
    '本課程無傷停機制，運動具有潛在運動傷害之風險，在課程中，如遇運動傷害之學員，需主動通報教練團，教練團將給予專業醫生及治療師之建議，並於受傷期間的課程中，給予個別化恢復運動能力之訓練及建議。',
  )
})
