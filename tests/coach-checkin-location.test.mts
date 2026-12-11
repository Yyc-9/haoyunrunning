import assert from 'node:assert/strict'
import test from 'node:test'

import { normalizeCoachCheckInPlace, readStoredCheckInPlace } from '../lib/coach-checkin-location.ts'

test('簽到地點只能選預設地點，不能改用打字內容', () => {
  const place = normalizeCoachCheckInPlace({
    requestedLabel: '我自己打的地址',
    sessionLocation: '新竹市',
    presetLocations: ['新竹市', '台北市'],
    latitude: null,
    longitude: null,
    accuracyMeters: null,
  })

  assert.equal(place?.locationLabel, '新竹市')
  assert.equal(place?.source, 'preset')
  assert.equal(place?.latitude, null)
})

test('選到其他預設地點時保留該地點，並在座標有效時標記 GPS', () => {
  const place = normalizeCoachCheckInPlace({
    requestedLabel: '臺北市',
    sessionLocation: '新竹市',
    presetLocations: ['新竹市', '台北市'],
    latitude: 25.033,
    longitude: 121.565,
    accuracyMeters: 12,
  })

  assert.equal(place?.locationLabel, '台北市')
  assert.equal(place?.source, 'gps')
  assert.equal(place?.latitude, 25.033)
  assert.equal(place?.longitude, 121.565)
  assert.equal(place?.accuracyMeters, 12)
})

test('無效座標不會被當成 GPS', () => {
  const place = normalizeCoachCheckInPlace({
    requestedLabel: '新竹市',
    sessionLocation: '新竹市',
    presetLocations: ['新竹市'],
    latitude: 120,
    longitude: 10,
    accuracyMeters: -1,
  })

  assert.equal(place?.source, 'preset')
  assert.equal(place?.latitude, null)
  assert.equal(place?.longitude, null)
})

test('沒有任何預設地點時不保存自由文字', () => {
  assert.equal(normalizeCoachCheckInPlace({
    requestedLabel: '臨時輸入',
    sessionLocation: '',
    presetLocations: [],
    latitude: 25,
    longitude: 121,
    accuracyMeters: 5,
  }), null)
})

test('已保存的簽到地點可以從審計快照讀回', () => {
  const place = readStoredCheckInPlace({
    checkedInAt: '2026-12-10T10:00:00.000Z',
    checkInPlace: { locationLabel: '新竹市', latitude: 24.8, longitude: 120.96, accuracyMeters: 8, source: 'gps' },
  })

  assert.equal(place?.locationLabel, '新竹市')
  assert.equal(place?.source, 'gps')
})
