'use client'

import { useMemo, useState } from 'react'
import { CourseScheduleBadgeFields } from '@/components/admin/CourseScheduleBadgeFields'
import { type ScheduleBadge, scheduleBadgeHref } from '@/lib/schedule-badge'

const exampleClasses = [
  {
    slug: 'xinzhuang-beginner-thursday',
    name: '2027Q1週四新莊初階班',
    timetableName: '',
    classTime: '19:30（1.5-2 小時）',
    location: '新北市',
    meetingPoint: '新莊體育場',
  },
  {
    slug: 'zhubei-night-run-monday-3',
    name: '好運跑班X混合訓練',
    timetableName: '',
    classTime: '19:07（1.5-2 小時）',
    location: '新竹市',
    meetingPoint: '竹市體育場',
  },
  {
    slug: 'taipei-pb-tuesday',
    name: '2026Q3週二台北PB班',
    timetableName: '',
    classTime: '19:07（1.5-2 小時）',
    location: '台北',
    meetingPoint: '台大田徑場',
  },
  {
    slug: 'taipei-morning-run-saturday',
    name: '2026Q3週六台北早鳥班',
    timetableName: '',
    classTime: '06:37',
    location: '台北',
    meetingPoint: '台大田徑場',
  },
]

export default function ScheduleBadgePreviewClient() {
  const [slug, setSlug] = useState(exampleClasses[0].slug)
  const [badges, setBadges] = useState<Record<string, ScheduleBadge | undefined>>({
    'xinzhuang-beginner-thursday': { type: 'new', position: 'top-left', style: 'gold' },
    'zhubei-night-run-monday-3': { type: 'new', position: 'top-right', style: 'gold' },
    'taipei-pb-tuesday': { type: 'custom', position: 'top-left', style: 'blue', text: '熱門' },
    'taipei-morning-run-saturday': { type: 'custom', position: 'bottom-right', style: 'green', text: '限定' },
  })
  const badge = badges[slug]
  const selected = exampleClasses.find((course) => course.slug === slug) ?? exampleClasses[0]
  const href = useMemo(() => scheduleBadgeHref(badges), [badges])

  return (
    <main className="mx-auto max-w-3xl px-4 py-24">
      <p className="text-sm font-black text-amber-800">預覽 · 不寫入資料庫 · 正式站不動</p>
      <h1 className="mt-2 text-2xl font-black text-apple-gray-900">超級管理員 · 課程資料 · 課表角標</h1>
      <p className="mt-3 text-sm leading-6 text-apple-gray-600">
        下面這段與後台「季度管理 → 管理這季課程」的角標欄位相同。此頁只讓你看控制項和課表位置。它不會儲存、不會發布，也不會把任何班級標成新班。示範班級只為展示角標怎麼放。
      </p>
      <div className="mt-6 overflow-hidden rounded-lg border border-black/10 bg-white">
        <div className="border-b border-black/10 px-5 py-4">
          <h2 className="text-lg font-black">課程資料</h2>
          <p className="mt-1 text-sm text-apple-gray-500">位置示意使用目前這班的課表卡片。班名太長時只在完整詞組之間換行。角標是卡片角落的圖，不是班名的一部分。</p>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <label className="md:col-span-2">
            <span className="mb-2 block text-xs font-bold text-apple-gray-500">用哪一班看位置（只為展示，不是選定新班）</span>
            <select value={slug} onChange={(event) => setSlug(event.target.value)} className="apple-input">
              {exampleClasses.map((course) => <option key={course.slug} value={course.slug}>{course.name}</option>)}
            </select>
          </label>
          <label>
            <span className="mb-2 block text-xs font-bold text-apple-gray-500">課程名稱</span>
            <input readOnly value={selected.name} className="apple-input" />
          </label>
          <label>
            <span className="mb-2 block text-xs font-bold text-apple-gray-500">課表顯示名稱</span>
            <input readOnly value={selected.timetableName} placeholder="留白時自動隱藏年份與季度" className="apple-input" />
          </label>
          <CourseScheduleBadgeFields
            badge={badge}
            previewSlug={slug}
            extraPreviewBadges={badges}
            english={false}
            sampleCourse={selected}
            onChange={(next) => setBadges((current) => ({ ...current, [slug]: next }))}
          />
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-apple-gray-600">
        目前預覽會同時套用你在各示範班級留下的角標。
        <a className="ml-2 font-bold text-apple-blue underline" href={href}>開啟課表預覽</a>
      </p>
    </main>
  )
}
