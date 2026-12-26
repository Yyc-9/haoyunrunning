'use client'

import {
  REGISTRATION_CHANNEL_CONVERSION_DEFINITION,
  formatChannelPercent,
  type RegistrationChannelStats,
} from '@/lib/registration-channel-stats'

export default function AdminRegistrationChannelStats({
  stats,
  sample = false,
  definition,
  countLabel,
}: {
  stats: RegistrationChannelStats
  sample?: boolean
  definition?: string
  countLabel?: string
}) {
  return (
    <section className="rounded-2xl border border-black/10 bg-white p-5" aria-label="報名渠道統計">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-lg font-black">報名渠道轉化率</h3>
          <p className="mt-1 text-sm leading-6 text-apple-gray-600">{definition ?? REGISTRATION_CHANNEL_CONVERSION_DEFINITION}</p>
        </div>
        {sample ? <p className="rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-900">示例資料</p> : null}
      </div>
      <p className="mt-3 text-sm font-semibold text-apple-gray-700">{countLabel ?? `本季報名 ${stats.totalRegistrations} 筆`}</p>
      <div className="mt-4 space-y-3 md:hidden">
        {stats.rows.map((row) => (
          <article key={row.channel} id={row.channel === 'unfilled' ? 'channel-stat-unfilled' : undefined} className="rounded-xl bg-apple-gray-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-black text-apple-gray-950">{row.label}</h4>
              <p className="text-sm font-black tabular-nums">{row.registrationCount ? formatChannelPercent(row.conversionRate) : '—'}</p>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div><dt className="text-apple-gray-500">報名數</dt><dd className="mt-1 font-bold tabular-nums">{row.registrationCount}</dd></div>
              <div><dt className="text-apple-gray-500">佔比</dt><dd className="mt-1 font-bold tabular-nums">{formatChannelPercent(row.share)}</dd></div>
              <div><dt className="text-apple-gray-500">已確認入帳</dt><dd className="mt-1 font-bold tabular-nums">{row.approvedCount}</dd></div>
            </dl>
          </article>
        ))}
      </div>
      <div className="mt-4 hidden overflow-x-auto md:block">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b border-black/10 text-apple-gray-500">
              <th className="py-2 pr-4 font-bold">渠道</th>
              <th className="py-2 pr-4 font-bold">報名數</th>
              <th className="py-2 pr-4 font-bold">佔比</th>
              <th className="py-2 pr-4 font-bold">已確認入帳</th>
              <th className="py-2 font-bold">轉化率</th>
            </tr>
          </thead>
          <tbody>
            {stats.rows.map((row) => (
              <tr key={row.channel} className="border-b border-black/5">
                <td className="py-3 pr-4 font-bold text-apple-gray-950">{row.label}</td>
                <td className="py-3 pr-4 tabular-nums">{row.registrationCount}</td>
                <td className="py-3 pr-4 tabular-nums">{formatChannelPercent(row.share)}</td>
                <td className="py-3 pr-4 tabular-nums">{row.approvedCount}</td>
                <td className="py-3 tabular-nums">{row.registrationCount ? formatChannelPercent(row.conversionRate) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
