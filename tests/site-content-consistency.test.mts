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
  assert.match(server, /unstable_cache/)
  assert.match(server, /PUBLIC_SITE_CONTENT_TAG/)
  assert.match(server, /HOME_HERO_SLIDES_TAG/)
})

test('公開內容可快取，後台更新會立刻失效，登入資料不快取', () => {
  const layout = source('app/layout.tsx')
  const provider = source('app/site-content-provider.tsx')
  const admin = source('app/api/admin/route.ts')
  const enrollment = source('app/api/course-enrollments/route.ts')
  assert.doesNotMatch(layout, /dynamic = 'force-dynamic'/)
  assert.match(layout, /export const revalidate = 30/)
  assert.match(layout, /initialContent=\{initialContent\}/)
  assert.match(provider, /initialContent \?\? defaultSiteContent/)
  assert.match(provider, /payload\.source === 'database'/)
  assert.match(provider, /hasSyncedContent \|\| pathname.startsWith\('\/admin'\)/)
  assert.doesNotMatch(provider, /setContent\(defaultSiteContent\)/)
  for (const event of ['online', 'pageshow', 'visibilitychange']) assert.ok(provider.includes(`'${event}'`))
  assert.match(admin, /revalidateTag\('site-content'\)/)
  assert.match(enrollment, /Cache-Control': 'private, no-store, max-age=0'/)
  assert.match(enrollment, /revalidateTag\('site-content'\)/)
})

test('首頁相片與滑動軌跡只使用發布清單，不混入寫死舊相片', () => {
  const hero = source('components/HeroSection.tsx')
  assert.doesNotMatch(hero, /storyImages|about-belief-speed|testimonial-together/)
  assert.match(hero, /managedImages.slice\(0, 3\)/)
  const server = source('lib/home-content-server.ts')
  assert.doesNotMatch(server, /defaultHeroSlides/)
})

test('課程總覽只保留一個主標題，商店首屏帶入伺服器商品', () => {
  const courses = source('components/CoursesSection.tsx')
  const shopPage = source('app/shop/page.tsx')
  const shopClient = source('app/shop/ShopCatalogClient.tsx')
  assert.equal([...courses.matchAll(/<h1[\s>]/g)].length, 1)
  assert.match(courses, /<h1 className="sr-only">\{coursesPage.heroTitle\}<\/h1>/)
  assert.match(shopPage, /loadPublicShopProducts/)
  assert.match(shopClient, /initialProducts/)
  assert.doesNotMatch(shopPage, /force-dynamic/)
  assert.match(source('next.config.ts'), /devIndicators:\s*false/)
})
