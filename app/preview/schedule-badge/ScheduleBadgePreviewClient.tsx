'use client'

import { useMemo, useState } from 'react'
import { useSiteContent } from '@/app/site-content-provider'
import { CourseScheduleBadgeFields } from '@/components/admin/CourseScheduleBadgeFields'
import type { ManagedCourse } from '@/lib/managed-courses'
import type { ScheduleBadgeSampleCourse } from '@/lib/schedule-badge-sample'
import { type ScheduleBadge, scheduleBadgeHref } from '@/lib/schedule-badge'

const xinzhuangSlug = 'hsinchu-beginner-tuesday'

function isXinzhuangClass(course: { slug: string; name: string }) {
  return course.slug === xinzhuangSlug || course.name.includes('週四新莊初階班')
}

function sampleFromCourse(course: ManagedCourse): ScheduleBadgeSampleCourse {
  return {
    name: course.name,
    timetableName: course.timetableName ?? '',
    classTime: course.classTime,
    location: course.location,
    meetingPoint: course.meetingPoint,
    publicPricing: course.publicPricing ?? null,
  }
}

export default function ScheduleBadgePreviewClient() {
  const { sourceCourses, hasSyncedContent } = useSiteContent()
  const courses = sourceCourses
  const [slug, setSlug] = useState(xinzhuangSlug)
  const [badges, setBadges] = useState<Record<string, ScheduleBadge | undefined>>({
    [xinzhuangSlug]: { type: 'new', position: 'top-left', style: 'gold' },
  })
  const selected = courses.find((course) => course.slug === slug) ?? courses.find(isXinzhuangClass) ?? null
  const href = useMemo(() => scheduleBadgeHref(badges), [badges])

  return (
    <main className="mx-auto max-w-3xl px-4 py-24">
      <p className="text-sm font-black text-amber-800">預覽 · 不寫入資料庫 · 正式站不動</p>
      <h1 className="mt-2 text-2xl font-black text-apple-gray-900">超級管理員 · 課程資料 · 課表角標</h1>
      <p className="mt-3 text-sm leading-6 text-apple-gray-600">
        下面這段與後台「季度管理 → 管理這季課程」的角標欄位相同。位置示意讀取目前班級已發布的課表名稱、時間、地點與費用，不會儲存、不會發布，也不會把任何班級標成新班。
      </p>
      <div className="mt-6 overflow-hidden rounded-lg border border-black/10 bg-white">
        <div className="border-b border-black/10 px-5 py-4">
          <h2 className="text-lg font-black">課程資料</h2>
          <p className="mt-1 text-sm text-apple-gray-500">位置示意使用目前這班的課表卡片。班名太長時只在完整詞組之間換行。角標是卡片角落的圖，不是班名的一部分。</p>
        </div>
        {!hasSyncedContent || !selected ? (
          <p role="status" className="p-5 text-sm font-bold text-apple-gray-600">正在讀取目前班級的課表資料…</p>
        ) : (
          <div className="grid gap-4 p-5 md:grid-cols-2">
            <label className="md:col-span-2">
              <span className="mb-2 block text-xs font-bold text-apple-gray-500">用哪一班看位置（只為展示，不是選定新班）</span>
              <select value={selected.slug} onChange={(event) => setSlug(event.target.value)} className="apple-input">
                {courses.map((course) => <option key={course.slug} value={course.slug}>{course.name}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-2 block text-xs font-bold text-apple-gray-500">課程名稱</span>
              <input readOnly value={selected.name} className="apple-input" />
            </label>
            <label>
              <span className="mb-2 block text-xs font-bold text-apple-gray-500">課表顯示名稱</span>
              <input readOnly value={selected.timetableName ?? ''} placeholder="留白時自動隱藏年份與季度" className="apple-input" />
            </label>
            <CourseScheduleBadgeFields
              badge={badges[selected.slug]}
              previewSlug={selected.slug}
              extraPreviewBadges={badges}
              english={false}
              sampleCourse={sampleFromCourse(selected)}
              onChange={(next) => setBadges((current) => ({ ...current, [selected.slug]: next }))}
            />
          </div>
        )}
      </div>
      <p className="mt-4 text-sm leading-6 text-apple-gray-600">
        目前預覽會同時套用你在各示範班級留下的角標。
        <a className="ml-2 font-bold text-apple-blue underline" href={href}>開啟課表預覽</a>
      </p>
    </main>
  )
}
