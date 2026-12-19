import assert from 'node:assert/strict'
import test from 'node:test'

import { toSimplifiedWebsiteText, toTraditionalWebsiteText } from '../lib/traditional-chinese.ts'
import { toTraditionalWithOpenCC } from '../lib/traditional-opencc.ts'

test('控制不會被通用繁體轉換誤寫為控製', () => {
  assert.equal(toTraditionalWebsiteText('呼吸與節奏控制、配速控製'), '呼吸與節奏控制、配速控制')
})

test('馬拉松在繁體轉換後仍使用正確用字', () => {
  assert.equal(toTraditionalWebsiteText('波士頓馬拉松'), '波士頓馬拉松')
  assert.equal(toTraditionalWebsiteText('波士顿马拉松'), '波士頓馬拉松')
  assert.equal(toTraditionalWebsiteText('全程馬拉鬆'), '全程馬拉松')
})

test('顯示用臺北，且不改台大或竹北', () => {
  assert.equal(toTraditionalWebsiteText('週二台北 PB班在台北市'), '週二臺北 PB班在臺北市')
  assert.equal(toTraditionalWebsiteText('台大田徑場、竹北、台中'), '台大田徑場、竹北、台中')
})

test('教練姓氏周不會被繁體轉換成週', () => {
  assert.equal(toTraditionalWebsiteText('周贤峰教练'), '周賢峰教練')
  assert.equal(toTraditionalWebsiteText('週賢峰教練'), '周賢峰教練')
  assert.equal(toTraditionalWithOpenCC('周贤峰教练'), '周賢峰教練')
  assert.equal(toSimplifiedWebsiteText('週賢峰教練'), '周贤峰教练')
})
