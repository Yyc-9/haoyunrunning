import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const {
  frequentTrackVenueNames,
  meetingPointGroups,
  storedMeetingPointsOutsideCatalog,
  trackVenueCountyOrder,
  trackVenues,
} = await import('../lib/track-venues.ts')

test('frequent tracks stay at the top in the requested order', () => {
  assert.deepEqual(frequentTrackVenueNames, [
    '板橋第一運動場',
    '三重區綜合運動場',
    '臺北田徑場',
    '板橋第二運動場',
  ])
  const groups = meetingPointGroups({ query: '', county: 'all', stored: ['新莊體育場'] })
  assert.equal(groups[0]?.title, '常用')
  assert.deepEqual(groups[0]?.options, [...frequentTrackVenueNames])
})

test('public tracks are grouped by county and every county has a verified venue', () => {
  const counties = new Set(trackVenues.map((venue) => venue.county))
  for (const county of trackVenueCountyOrder) {
    assert.equal(counties.has(county), true, county)
  }
  const groups = meetingPointGroups({ query: '', county: '新北市', stored: [] })
  assert.equal(groups.some((group) => group.title === '新北市' && group.options.includes('新莊田徑場')), true)
  assert.equal(groups.some((group) => group.options.includes('板橋第一運動場')), true)
  assert.equal(groups.some((group) => group.options.includes('臺北田徑場')), false)
})

test('search treats 台 and 臺 as the same and keeps custom stored places', () => {
  const groups = meetingPointGroups({ query: '台北', county: 'all', stored: ['新莊體育場', '台大田徑場'] })
  assert.deepEqual(groups.flatMap((group) => group.options), ['臺北田徑場'])
  assert.deepEqual(storedMeetingPointsOutsideCatalog(['新莊體育場', '板橋第一運動場', '台大田徑場']), ['台大田徑場', '新莊體育場'])
  const custom = meetingPointGroups({ query: '', county: '已用過', stored: ['新莊體育場'], current: '臨時集合點' })
  assert.deepEqual(custom[0]?.options.includes('新莊體育場'), true)
  assert.deepEqual(custom[0]?.options.includes('臨時集合點'), true)
  assert.equal(trackVenues.some((venue) => venue.name === '台北田徑場'), false)
})
