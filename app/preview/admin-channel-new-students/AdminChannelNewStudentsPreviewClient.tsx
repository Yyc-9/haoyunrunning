'use client'

import Link from 'next/link'
import AdminRegistrationChannelStats from '@/components/admin/AdminRegistrationChannelStats'
import { NEW_STUDENT_REGISTRATION_CHANNEL_CONVERSION_DEFINITION } from '@/lib/registration-channel-stats'
import {
  previewEnrollmentChannelLabel,
  previewEnrollmentCountedInPanel,
  previewEnrollmentStatusLabel,
  previewEnrollmentStudentTypeLabel,
  previewNewStudentChannelSeasonRecords,
  previewNewStudentChannelSeasonSummary,
  previewNewStudentChannelStats,
} from '@/lib/registration-channel-preview-sample'

const sampleMetrics = [
  ['已確認入帳', previewNewStudentChannelSeasonRecords.filter((record) => record.status === 'approved').length],
  ['已回報，待人工核對', previewNewStudentChannelSeasonRecords.filter((record) => record.status === 'pending_review').length],
  ['待匯款', previewNewStudentChannelSeasonRecords.filter((record) => record.status === 'pending_transfer').length],
  ['需補充／重複待處理', previewNewStudentChannelSeasonRecords.filter((record) => record.status === 'rejected').length],
  ['本季報名學員', previewNewStudentChannelSeasonSummary.total],
  ['本季班級', 4],
] as const

export default function AdminChannelNewStudentsPreviewClient() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-24 sm:px-6">
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
        預覽 · 示例資料 · 不寫入資料庫 · 正式後台總覽尚未改動
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
        <Link href="/preview/registration-channel" className="rounded-full border border-black/10 px-3 py-1.5">新生報名渠道</Link>
        <Link href="/preview/admin-channel-overview" className="rounded-full border border-black/10 px-3 py-1.5">現行總覽渠道統計</Link>
        <Link href="/preview/admin-channel-new-students" className="rounded-full border border-black/10 px-3 py-1.5">只統計新生</Link>
      </div>

      <section className="mt-6 space-y-6" aria-label="季度總覽預覽">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-black/10 bg-white p-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-black">季度總覽</h1>
            <p className="mt-1 text-sm text-apple-gray-600">管理員後台總覽預覽。報名渠道轉化率只統計新生。數字皆為示例。</p>
          </div>
          <p className="text-sm font-bold text-apple-gray-700">查看季度：示例季度 · 當前招生</p>
        </div>
        <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">
          示例季度 · 招生中。此頁不讀取、不改寫真實報名。示例本季共 {previewNewStudentChannelSeasonSummary.total} 筆，其中新生 {previewNewStudentChannelSeasonSummary.newCount} 筆、舊生 {previewNewStudentChannelSeasonSummary.returningCount} 筆。
        </p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {sampleMetrics.map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-black/10 bg-white p-5">
              <p className="text-sm text-apple-gray-600">{label}</p>
              <p className="mt-3 text-3xl font-black tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <AdminRegistrationChannelStats
          stats={previewNewStudentChannelStats}
          sample
          definition={NEW_STUDENT_REGISTRATION_CHANNEL_CONVERSION_DEFINITION}
          countLabel={`本季新生報名 ${previewNewStudentChannelStats.totalRegistrations} 筆`}
        />
        <div className="rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="text-lg font-black">示例報名清單</h2>
          <p className="mt-2 text-sm leading-6 text-apple-gray-600">
            以下皆為示例姓名。新生會填寫報名渠道並計入上方轉化率面板。舊生照常報名，不填寫報名渠道，也不計入面板總數、各渠道佔比、轉化率或未填寫。
          </p>
          <div className="mt-4 space-y-3 md:hidden">
            {previewNewStudentChannelSeasonRecords.map((record) => (
              <article key={record.id} className="rounded-xl bg-apple-gray-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-black text-apple-gray-950">{record.displayName}</h3>
                  <p className={`text-xs font-black ${previewEnrollmentCountedInPanel(record) ? 'text-emerald-700' : 'text-apple-gray-500'}`}>
                    {previewEnrollmentCountedInPanel(record) ? '計入轉化率' : '不計入轉化率'}
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div><dt className="text-apple-gray-500">身分</dt><dd className="mt-1 font-bold">{previewEnrollmentStudentTypeLabel(record)}</dd></div>
                  <div><dt className="text-apple-gray-500">渠道</dt><dd className="mt-1 font-bold">{previewEnrollmentChannelLabel(record)}</dd></div>
                  <div><dt className="text-apple-gray-500">狀態</dt><dd className="mt-1 font-bold">{previewEnrollmentStatusLabel(record.status)}</dd></div>
                </dl>
              </article>
            ))}
          </div>
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-apple-gray-500">
                  <th className="py-2 pr-4 font-bold">示例學員</th>
                  <th className="py-2 pr-4 font-bold">身分</th>
                  <th className="py-2 pr-4 font-bold">報名渠道</th>
                  <th className="py-2 pr-4 font-bold">狀態</th>
                  <th className="py-2 font-bold">轉化率面板</th>
                </tr>
              </thead>
              <tbody>
                {previewNewStudentChannelSeasonRecords.map((record) => (
                  <tr key={record.id} className="border-b border-black/5">
                    <td className="py-3 pr-4 font-bold text-apple-gray-950">{record.displayName}</td>
                    <td className="py-3 pr-4">{previewEnrollmentStudentTypeLabel(record)}</td>
                    <td className="py-3 pr-4">{previewEnrollmentChannelLabel(record)}</td>
                    <td className="py-3 pr-4">{previewEnrollmentStatusLabel(record.status)}</td>
                    <td className={`py-3 font-bold ${previewEnrollmentCountedInPanel(record) ? 'text-emerald-700' : 'text-apple-gray-500'}`}>
                      {previewEnrollmentCountedInPanel(record) ? '計入' : '不計入'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  )
}
