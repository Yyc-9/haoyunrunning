import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('內容接口禁止 CDN 過期回傳，故障回傳 503 而不是舊預設內容', () => {
  const api = source('app/api/site-content/route.ts')
  assert.match(api, /status: 503/)
  assert.match(api, /'Vercel-CDN-Cache-Control': 'no-store'/)
  assert.match(api, /'Cache-Control': 'no-store, max-age=0'/)
  assert.doesNotMatch(api, /stale-while-revalidate|defaultSiteContent|source: 'fallback'/)
  const server = source('lib/public-site-content-server.ts')
  assert.match(server, /if \(error\) throw error/)
  assert.match(server, /if \(coachError\) throw coachError/)
  assert.doesNotMatch(server, /unstable_cache/)
})

test('首屏使用當次資料，更新失敗不得覆蓋已發布內容', () => {
  const layout = source('app/layout.tsx')
  const provider = source('app/site-content-provider.tsx')
  assert.match(layout, /dynamic = 'force-dynamic'/)
  assert.match(layout, /initialContent=\{initialContent\}/)
  assert.match(provider, /initialContent \?\? defaultSiteContent/)
  assert.match(provider, /payload\.source === 'database'/)
  assert.match(provider, /hasSyncedContent \|\| pathname.startsWith\('\/admin'\)/)
  assert.doesNotMatch(provider, /setContent\(defaultSiteContent\)/)
  for (const event of ['online', 'pageshow', 'visibilitychange']) assert.ok(provider.includes(`'${event}'`))
})

test('首頁英雄區保留標題與課程入口，不再渲染拍立得拼貼與精神卡', () => {
  const hero = source('components/HeroSection.tsx')
  const home = source('app/page.tsx')
  assert.doesNotMatch(hero, /storyImages|about-belief-speed|testimonial-together/)
  assert.doesNotMatch(hero, /home-hero-photo|home-hero-story-stamp|NURTURE EVERY RUN|managedImages|initialImages/)
  assert.match(hero, /認識跑步，/)
  assert.match(hero, /找回屬於自己的步調。/)
  assert.match(hero, /查看本期課程/)
  assert.doesNotMatch(home, /getHomeHeroSlides|initialImages/)
})
