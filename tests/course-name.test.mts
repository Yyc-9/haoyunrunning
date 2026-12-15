import assert from 'node:assert/strict'
import test from 'node:test'
import { seasonCourseName, courseTimetableName, courseTimetableTitlePhrases } from '../lib/course-name.ts'
import { registerHooks } from 'node:module'
registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })
const { toEnglishWebsiteText } = await import('../lib/english-website.ts')
const { normalizeCourseOverrides } = await import('../lib/site-content.ts')
const { applyCourseOverrides } = await import('../lib/managed-courses.ts')
const { normalizeRegistrationStudentName } = await import('../lib/course-registration-form.ts')

test('special courses retain their authored name without an automatic quarter prefix', () => {
  const overrides = normalizeCourseOverrides({ special: { name: '2026好運跑班X混合訓練', includeSeasonInName: false } })
  assert.equal(overrides.special.includeSeasonInName, false)
  assert.equal(seasonCourseName(overrides.special.name!, '2026-Q4', overrides.special.includeSeasonInName), '2026好運跑班X混合訓練')
  assert.equal(seasonCourseName(overrides.special.name!, '2027-Q1', false), '2026好運跑班X混合訓練')
  assert.equal(normalizeCourseOverrides({ regular: { name: '週二跑班' } }).regular.includeSeasonInName, true)
})

test('prefilled student names correct only the specified imported name variants', () => {
  assert.equal(normalizeRegistrationStudentName('谢珮琪'), '謝珮琪')
  assert.equal(normalizeRegistrationStudentName('週怡君'), '周怡君')
  assert.equal(normalizeRegistrationStudentName('周謝臺台'), '周謝臺台')
  assert.equal(normalizeRegistrationStudentName(''), '')
})

test('timetable hides season prefixes without losing weekdays or meaningful name content', () => {
  for (const name of ['2026Q4週一竹北夜跑', '2027-Q1週一竹北夜跑', 'Q4週一竹北夜跑', '2026 好運跑步訓練營 X 週一竹北夜跑']) {
    assert.equal(courseTimetableName(name), '週一竹北夜跑')
  }
  assert.equal(courseTimetableName('2026Q42026好運跑班X綜合體能訓練'), '好運跑班X綜合體能訓練')
  assert.equal(courseTimetableName('週二台北PB班'), '週二台北PB班')
})

test('administrator timetable name survives normalization and public course mapping independently of formal name', () => {
  const overrides = normalizeCourseOverrides({ 'test-course': { name: '2026Q4週一竹北夜跑', timetableName: '  竹北夜跑訓練班  ' } })
  const [course] = applyCourseOverrides(overrides, { onlyConfigured: true })
  assert.equal(courseTimetableName(course.name, course.timetableName), '竹北夜跑訓練班')
  assert.equal(course.name, '2026Q4週一竹北夜跑')
  const cleared = normalizeCourseOverrides({ 'test-course': { ...overrides['test-course'], timetableName: '  ' } })
  assert.equal(courseTimetableName(cleared['test-course'].name!, cleared['test-course'].timetableName), '週一竹北夜跑')
  assert.equal(normalizeCourseOverrides({ 'test-course': { timetableName: 'x'.repeat(200) } })['test-course'].timetableName?.length, 180)
})

test('timetable titles wrap only between complete phrases and never leave one character alone', () => {
  const cases: Array<[string, string[]]> = [
    ['週四新莊初階班', ['週四新莊', '初階班']],
    ['周四新莊初階班', ['周四新莊', '初階班']],
    ['好運跑班X混合訓練', ['好運跑班X', '混合訓練']],
    ['好運跑班Ｘ混合訓練', ['好運跑班Ｘ', '混合訓練']],
    ['週二台北PB班', ['週二台北', 'PB班']],
    ['週三竹北初階班💡', ['週三竹北', '初階班💡']],
    ['週二竹北早鳥班⭐️', ['週二竹北', '早鳥班⭐️']],
    ['週一竹北夜跑班', ['週一竹北', '夜跑班']],
    ['週三新竹早鳥班', ['週三新竹', '早鳥班']],
    ['週四竹南初階班', ['週四竹南', '初階班']],
    ['週六台北早鳥班', ['週六台北', '早鳥班']],
    ['Thursday Taipei Beginner Class', ['Thursday Taipei', 'Beginner Class']],
    ['2026 Nurture Running Team × Mixed Training', ['2026 Nurture Running Team ×', 'Mixed Training']],
  ]
  for (const [name, phrases] of cases) {
    assert.deepEqual(courseTimetableTitlePhrases(name), phrases)
    assert.equal(phrases.join(name.includes(' ') ? ' ' : ''), name)
  }

  for (const name of ['週二班', '夜跑班', '班', 'PB']) {
    const phrases = courseTimetableTitlePhrases(name)
    assert.deepEqual(phrases, [name])
  }

  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  for (const name of ['週四新莊初階班', '好運跑班X混合訓練', 'Team × Mixed', 'A B Class']) {
    const phrases = courseTimetableTitlePhrases(name)
    assert.ok(phrases.length >= 1)
    for (const phrase of phrases) {
      assert.ok([...segmenter.segment(phrase)].length >= 2 || phrases.length === 1)
    }
    assert.equal(phrases.some((phrase) => [...segmenter.segment(phrase)].length < 2), phrases.length === 1 && [...segmenter.segment(name)].length < 2)
  }
})

test('names use the offering quarter without repeated or outdated prefixes', () => {
  assert.equal(seasonCourseName('2026 好運跑步訓練營 X 週三竹北夜跑班', '2026-Q4'), '2026Q4週三竹北夜跑班')
  assert.equal(seasonCourseName('2026Q4週三竹北夜跑班', '2027-Q1'), '2027Q1週三竹北夜跑班')
  assert.equal(seasonCourseName('2026Q3週二台北PB班', '2026-Q3'), '2026Q3週二台北PB班')
  assert.equal(seasonCourseName('週三竹北夜跑班', 'custom'), '週三竹北夜跑班')
})

test('compact names translate with the year and quarter intact', () => {
  assert.equal(toEnglishWebsiteText('2026Q4週二台北PB班'), '2026Q4 Tuesday Taipei PB Class')
  for (const name of ['2026Q4週三竹北夜跑班', '2026Q4週四新莊初階班', '2026Q3週二竹市初心補習班']) {
    const translated = toEnglishWebsiteText(name)
    assert.ok(translated.startsWith(name.slice(0, 6)))
    assert.ok(!/[\u3400-\u9fff]/u.test(translated))
  }
})
