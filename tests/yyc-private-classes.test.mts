import test from 'node:test'
import assert from 'node:assert/strict'
import { privateClassesFor, YYC_ACCOUNT_ID } from '../lib/yyc-private-classes.ts'

test('只有指定帳號看得到私人任課班和報名班', () => {
  const view = privateClassesFor(YYC_ACCOUNT_ID)
  assert.equal(view?.accountName, 'yc Y (Yyc)')
  assert.equal(view?.nickname, 'yyc')
  assert.equal(view?.duty.courseName, '2026Q4週三新竹早鳥班')
  assert.equal(view?.duty.courseSlug, 'hsinchu-morning-run-wednesday')
  assert.equal(view?.duty.seasonCode, '2026-Q4')
  assert.equal(view?.enrollment.courseName, '2026Q4週一竹北夜跑班')
  assert.equal(view?.enrollment.courseSlug, 'zhubei-night-run-monday')
  assert.notEqual(view?.duty.courseSlug, view?.enrollment.courseSlug)
})

test('其他帳號、其他管理員和訪客都讀不到', () => {
  assert.equal(privateClassesFor(null), null)
  assert.equal(privateClassesFor(undefined), null)
  assert.equal(privateClassesFor(''), null)
  assert.equal(privateClassesFor('11111111-1111-4111-8111-111111111111'), null)
  assert.equal(privateClassesFor(YYC_ACCOUNT_ID.toUpperCase()), null)
  assert.equal(privateClassesFor(`${YYC_ACCOUNT_ID} `), null)
})
