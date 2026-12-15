import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { courseSignupButtonLabel } from '../lib/course-signup-label.ts'

test('未登入時課程報名按鈕維持原本的兩種文案', () => {
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: false, english: false, surface: 'detail' }), '登入後確認費用並報名')
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: false, english: false, surface: 'mobile-bar' }), '確認費用並報名')
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: false, english: true, surface: 'detail' }), 'Sign in to confirm the fee and register')
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: false, english: true, surface: 'mobile-bar' }), 'Confirm fee')
})

test('已登入時電腦白按鈕與手機底欄都改為立即報名', () => {
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: true, english: false, surface: 'detail' }), '立即報名')
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: true, english: false, surface: 'mobile-bar' }), '立即報名')
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: true, english: true, surface: 'detail' }), 'Register now')
  assert.equal(courseSignupButtonLabel({ enrollmentOpen: true, loggedIn: true, english: true, surface: 'mobile-bar' }), 'Register now')
})

test('已結束招生的按鈕不因登入改成立即報名', () => {
  for (const loggedIn of [false, true]) {
    for (const surface of ['detail', 'mobile-bar'] as const) {
      assert.equal(courseSignupButtonLabel({ enrollmentOpen: false, loggedIn, english: false, surface }), '詢問插班或下一季')
      assert.equal(courseSignupButtonLabel({ enrollmentOpen: false, loggedIn, english: true, surface }), 'Ask about a late join')
    }
  }
})

test('課程詳情的兩個報名入口只改標籤，仍前往原本的報名頁', () => {
  const source = readFileSync(new URL('../app/courses/[slug]/CourseDetailClient.tsx', import.meta.url), 'utf8')
  assert.match(source, /courseSignupButtonLabel\(\{/)
  assert.equal(source.match(/href=\{registerHref\}/g)?.length, 2)
  assert.match(source, /signupLabel\('detail'\)/)
  assert.match(source, /signupLabel\('mobile-bar'\)/)
  assert.doesNotMatch(source, /router\.push|window\.location/)
})
