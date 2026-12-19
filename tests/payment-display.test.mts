import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { legacyPaymentDisplay, usesLegacyPaymentArtwork, validatePaymentDisplay, paymentDisplaySvg } from '../lib/payment-display.ts'

test('payment settings preserve leading zeros and allow removing a QR image', () => {
  assert.equal(validatePaymentDisplay(legacyPaymentDisplay).accountNumber, legacyPaymentDisplay.accountNumber)
  assert.equal(validatePaymentDisplay(legacyPaymentDisplay).qrCodeUrl, '')
})
test('changing the bank account cannot keep the original transfer QR', () => {
  assert.equal(validatePaymentDisplay({ ...legacyPaymentDisplay, useLegacyQr: true }).useLegacyQr, true)
  assert.throws(() => validatePaymentDisplay({ ...legacyPaymentDisplay, accountNumber: '123456789', useLegacyQr: true }))
})
test('invalid payment fields and unsafe QR URLs cannot be published', () => {
  for (const change of [{ bankCode: '82' }, { accountNumber: '1234' }, { qrCodeUrl: 'javascript:alert(1)' }, { qrCodeUrl: 'https://user:password@example.com/qr.png' }]) assert.throws(() => validatePaymentDisplay({ ...legacyPaymentDisplay, ...change }))
})
test('the printed card is shown only for the current legacy account and its embedded QR', () => {
  assert.equal(usesLegacyPaymentArtwork(legacyPaymentDisplay), true)
  assert.equal(usesLegacyPaymentArtwork({ ...legacyPaymentDisplay, qrCodeUrl: 'data:image/png;base64,aaaa' }), true)
  assert.equal(usesLegacyPaymentArtwork({ ...legacyPaymentDisplay, qrCodeUrl: 'https://example.com/qr.png' }), false)
  assert.equal(usesLegacyPaymentArtwork({ ...legacyPaymentDisplay, bankCode: '001' }), false)
})

test('the clearer payment card image is the original JPEG, shared by the page and the legacy image file', () => {
  const original = readFileSync(new URL('../public/payment/payment-info-card.jpg', import.meta.url))
  const legacy = readFileSync(new URL('../private/course-registration/payment-info.jpg', import.meta.url))
  assert.equal(createHash('sha256').update(original).digest('hex'), '037419b5eb49e5cadf175cb8d50c8e4c5387bde8dde6458ee157ad69206baa72')
  assert.deepEqual(original, legacy)
  assert.deepEqual(jpegSize(original), { width: 1284, height: 649 })
})

function jpegSize(buffer: Buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new Error('not a jpeg')
  let offset = 2
  while (offset + 8 < buffer.length) {
    if (buffer[offset] !== 0xff) throw new Error('broken jpeg marker')
    const marker = buffer[offset + 1]
    if (marker === 0xd8) { offset += 2; continue }
    if (marker === 0xd9 || marker === 0xda) break
    const length = buffer.readUInt16BE(offset + 2)
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) }
    }
    offset += 2 + length
  }
  throw new Error('jpeg size missing')
}

test('legacy image clients receive escaped current bank information', () => {
  const svg = paymentDisplaySvg({ ...legacyPaymentDisplay, bankName: '<script>銀行&</script>', accountNumber: '111111111' })
  assert.ok(svg.includes('111111111'))
  assert.ok(svg.includes('&lt;script&gt;'))
  assert.ok(!svg.includes('<script>'))
})
