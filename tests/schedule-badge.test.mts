import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const {
  cleanBadgeText,
  decodeScheduleBadgePreview,
  encodeScheduleBadgePreview,
  normalizeScheduleBadge,
  scheduleBadgeWrittenToDatabase,
} = await import('../lib/schedule-badge.ts')
const { normalizeCourseOverrides } = await import('../lib/site-content.ts')
const { scheduleBadgeSampleCard } = await import('../lib/schedule-badge-sample.ts')

test('NEW badge keeps the supplied yellow ribbon and ignores a custom color', () => {
  const badge = normalizeScheduleBadge({ type: 'new', position: 'bottom-left', style: 'red', text: 'NEW' })
  assert.deepEqual(badge, { type: 'new', position: 'bottom-left', style: 'gold' })
  assert.equal(normalizeScheduleBadge({ type: 'ribbon' }), undefined)
  assert.equal(normalizeScheduleBadge({ type: 'new', position: 'middle' })?.position, 'top-right')
})

test('custom badge text is trimmed to six characters and dropped when empty', () => {
  assert.equal(cleanBadgeText('  熱門班級示範  '), '熱門班級示範')
  assert.equal(cleanBadgeText('一二三四五六七'), '一二三四五六')
  const badge = normalizeScheduleBadge({ type: 'custom', position: 'top-left', style: 'blue', text: ' 熱門 ' })
  assert.deepEqual(badge, { type: 'custom', position: 'top-left', style: 'blue', text: '熱門' })
  assert.equal(normalizeScheduleBadge({ type: 'custom', text: '   ' }), undefined)
})

test('course overrides keep a valid badge and drop an empty one', () => {
  const overrides = normalizeCourseOverrides({
    'taipei-pb-tuesday': {
      name: '週二台北PB班',
      timetableName: '週二台北PB班⭐️',
      scheduleBadge: { type: 'custom', position: 'bottom-right', style: 'green', text: '限定' },
    },
    'zhubei-night-run-monday': { name: '週一竹北夜跑班', scheduleBadge: { type: 'custom', text: '' } },
  })
  assert.equal(overrides['taipei-pb-tuesday'].timetableName, '週二台北PB班⭐️')
  assert.deepEqual(overrides['taipei-pb-tuesday'].scheduleBadge, {
    type: 'custom',
    position: 'bottom-right',
    style: 'green',
    text: '限定',
  })
  assert.equal(overrides['zhubei-night-run-monday'].scheduleBadge, undefined)
})

test('preview encoding round-trips and non-production writes keep the stored badge', () => {
  const encoded = encodeScheduleBadgePreview({
    'zhubei-night-run-monday-3': { type: 'new', position: 'top-right', style: 'gold' },
    'not a slug': { type: 'new', position: 'top-right', style: 'gold' },
  })
  assert.deepEqual(decodeScheduleBadgePreview(encoded), {
    'zhubei-night-run-monday-3': { type: 'new', position: 'top-right', style: 'gold' },
  })
  const incoming = { type: 'new' as const, position: 'top-right' as const, style: 'gold' as const }
  const stored = { type: 'custom' as const, position: 'top-left' as const, style: 'red' as const, text: '熱門' }
  assert.equal(scheduleBadgeWrittenToDatabase(incoming, undefined, 'preview'), undefined)
  assert.deepEqual(scheduleBadgeWrittenToDatabase(incoming, stored, 'preview'), stored)
  assert.deepEqual(scheduleBadgeWrittenToDatabase(incoming, stored, 'production'), incoming)
  assert.equal(scheduleBadgeWrittenToDatabase(undefined, stored, 'development'), stored)
})

test('badge sample follows the class being edited and wraps its timetable name by phrase', () => {
  const card = scheduleBadgeSampleCard({
    name: '2027Q1週四新莊初階班',
    timetableName: '  ',
    classTime: '19:27（1.5-2 小時）',
    location: '新北市',
    meetingPoint: '新莊體育場',
    publicPricing: {
      kind: 'remaining',
      sessionCount: 11,
      amountText: 'NT$5,500',
    },
  })
  assert.equal(card.tone, 'beginner')
  assert.equal(card.title, '週四新莊初階班')
  assert.deepEqual(card.phrases, ['週四新莊', '初階班'])
  assert.equal(card.phrases.join(''), card.title)
  assert.equal(card.time, '19:27')
  assert.equal(card.place, '新北市 · 新莊體育場')
  assert.equal(card.pricing, '剩餘 11 堂 · 估算 NT$5,500')
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  for (const phrase of card.phrases) assert.ok([...segmenter.segment(phrase)].length >= 2)

  const custom = scheduleBadgeSampleCard({
    name: '2027Q1週四新莊初階班',
    timetableName: '週四新莊初階班⭐️',
    classTime: '19:30',
    location: '新北市',
    meetingPoint: '新莊體育場',
  })
  assert.equal(custom.title, '週四新莊初階班⭐️')
  assert.deepEqual(custom.phrases, ['週四新莊', '初階班⭐️'])

  const elite = scheduleBadgeSampleCard({
    name: '2026Q3週二台北PB班',
    classTime: '19:07（1.5-2 小時）',
    location: '台北',
    meetingPoint: '台大田徑場',
    publicPricing: { kind: 'ended', sessionCount: 0, amountText: '' },
  })
  assert.equal(elite.tone, 'elite')
  assert.deepEqual(elite.phrases, ['週二台北', 'PB班'])
  assert.equal(elite.time, '19:07')
  assert.equal(elite.place, '台北市 · 台大田徑場')
  assert.equal(elite.pricing, '本期已無新課次')

  const empty = scheduleBadgeSampleCard({ name: '混合訓練', classTime: '', location: '', meetingPoint: '' })
  assert.equal(empty.tone, 'advanced')
  assert.equal(empty.time, '')
  assert.equal(empty.place, '')
  assert.equal(empty.pricing, '')
})

test('badge preview reads the published class instead of a hardcoded time', () => {
  const source = readFileSync(new URL('../app/preview/schedule-badge/ScheduleBadgePreviewClient.tsx', import.meta.url), 'utf8')
  assert.match(source, /useSiteContent/)
  assert.match(source, /publicPricing: course\.publicPricing/)
  assert.equal(source.includes('19:30'), false)
  assert.equal(source.includes('NT$5,500'), false)
})
