'use client'

import Link from 'next/link'
import AdminRegistrationChannelStats from '@/components/admin/AdminRegistrationChannelStats'
import { previewRegistrationChannelStats } from '@/lib/registration-channel-preview-sample'

const sampleMetrics = [
  ['已確認入帳', 29],
  ['已回報，待人工核對', 7],
  ['待匯款', 3],
  ['需補充／重複待處理', 1],
  ['本季報名學員', 40],
  ['本季班級', 4],
] as const

export default function AdminChannelOverviewPreviewClient() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-24 sm:px-6">
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
        預覽 · 示例資料 · 不寫入資料庫 · 正式後台總覽尚未改動
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
        <Link href="/preview/registration-channel" className="rounded-full border border-black/10 px-3 py-1.5">新生報名渠道</Link>
        <Link href="/preview/admin-channel-overview" className="rounded-full border border-black/10 px-3 py-1.5">總覽渠道統計</Link>
        <Link href="/preview/admin-channel-new-students" className="rounded-full border border-black/10 px-3 py-1.5">只統計新生</Link>
      </div>

      <section className="mt-6 space-y-6" aria-label="季度總覽預覽">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-black/10 bg-white p-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-black">季度總覽</h1>
            <p className="mt-1 text-sm text-apple-gray-600">管理員後台總覽預覽，數字皆為示例。</p>
          </div>
          <p className="text-sm font-bold text-apple-gray-700">查看季度：示例季度 · 當前招生</p>
        </div>
        <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">示例季度 · 招生中。此頁不讀取、不改寫真實報名。</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {sampleMetrics.map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-black/10 bg-white p-5">
              <p className="text-sm text-apple-gray-600">{label}</p>
              <p className="mt-3 text-3xl font-black tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <AdminRegistrationChannelStats stats={previewRegistrationChannelStats} sample />
        <div className="rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="text-lg font-black">本季待核對</h2>
          <p className="mt-3 text-sm text-apple-gray-600">示例畫面不列出真實學員姓名或信箱。</p>
        </div>
      </section>
    </main>
  )
}
