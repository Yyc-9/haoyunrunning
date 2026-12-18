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
  })
  assert.equal(card.tone, 'beginner')
  assert.equal(card.title, '週四新莊初階班')
  assert.deepEqual(card.phrases, ['週四新莊', '初階班'])
  assert.equal(card.phrases.join(''), card.title)
  assert.equal('time' in card, false)
  assert.equal('place' in card, false)
  assert.equal('pricing' in card, false)
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  for (const phrase of card.phrases) assert.ok([...segmenter.segment(phrase)].length >= 2)

  const custom = scheduleBadgeSampleCard({
    name: '2027Q1週四新莊初階班',
    timetableName: '週四新莊初階班⭐️',
  })
  assert.equal(custom.title, '週四新莊初階班⭐️')
  assert.deepEqual(custom.phrases, ['週四新莊', '初階班⭐️'])

  const elite = scheduleBadgeSampleCard({
    name: '2026Q3週二台北PB班',
  })
  assert.equal(elite.tone, 'elite')
  assert.deepEqual(elite.phrases, ['週二台北', 'PB班'])

  const empty = scheduleBadgeSampleCard({ name: '混合訓練' })
  assert.equal(empty.tone, 'advanced')
  assert.equal(empty.title, '混合訓練')
})

test('badge sample card does not render time, place, or remaining sessions', () => {
  const preview = readFileSync(new URL('../app/preview/schedule-badge/ScheduleBadgePreviewClient.tsx', import.meta.url), 'utf8')
  const fields = readFileSync(new URL('../components/admin/CourseScheduleBadgeFields.tsx', import.meta.url), 'utf8')
  assert.match(preview, /useSiteContent/)
  assert.equal(preview.includes('19:30'), false)
  assert.equal(fields.includes('sampleCard.time'), false)
  assert.equal(fields.includes('sampleCard.place'), false)
  assert.equal(fields.includes('sampleCard.pricing'), false)
  assert.match(fields, /lg:grid-cols-\[minmax\(0,1fr\)_9\.25rem\]/)
  assert.equal(fields.includes('示意卡跟著目前正在編輯的班級'), false)
  assert.equal(fields.includes('The sample follows the class being edited'), false)
})
