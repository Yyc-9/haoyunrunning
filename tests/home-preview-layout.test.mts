import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { readGlobalsCss } from './read-globals-css.mts'

const navigation = readFileSync(new URL('../components/Navigation.tsx', import.meta.url), 'utf8')
const activities = readFileSync(new URL('../components/UpcomingActivitiesSection.tsx', import.meta.url), 'utf8')
const styles = readGlobalsCss()
const home = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8')

test('top navigation keeps a single register/login entry', () => {
  assert.equal(navigation.includes('t.common.login'), false)
  assert.equal(navigation.includes('LogIn'), false)
  assert.match(navigation, /\{t\.common\.joinNow\}/)
  assert.match(styles, /\.site-navigation\s*\{[^}]*position:\s*fixed;[^}]*z-index:\s*50;/s)
})

test('homepage hero fits under the fixed header on laptop heights', () => {
  assert.match(home, /home-page/)
  assert.match(home, /md:pt-24/)
  assert.match(styles, /\.home-page \.home-hero\s*\{[^}]*height:\s*min\(920px, calc\(100dvh - 6rem\)\);[^}]*max-height:\s*calc\(100dvh - 6rem\);[^}]*min-height:\s*0;/s)
})

test('homepage activity block keeps a blue title and the folded group card', () => {
  assert.match(activities, /<h2 className="text-3xl font-bold text-apple-blue md:text-4xl">/)
  assert.match(activities, /<summary className="min-h-11 cursor-pointer py-2 text-base font-bold text-apple-blue">/)
  assert.match(activities, /foldedOnly/)
  assert.match(activities, /announcement-details/)
  assert.doesNotMatch(activities, /foldedOnly \? null/)
})
