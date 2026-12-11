'use client'

import { useState } from 'react'
import { describeSessionPlanAccess, type SessionPlanGps } from '@/lib/class-session-plan'

const sessionStart = new Date('2026-12-11T19:00:00+08:00')
const sampleBody = '輕鬆跑 40 分鐘，配速可以說話。最後 5 分鐘放鬆。'

const clocks = {
  early: new Date('2026-12-11T17:00:00+08:00'),
  hour: new Date('2026-12-11T18:00:00+08:00'),
  during: new Date('2026-12-11T19:10:00+08:00'),
} as const

function AccessCard({
  testId,
  publishedAt,
  now,
  gps,
  body,
}: {
  testId: string
  publishedAt: string | null
  now: Date
  gps: SessionPlanGps
  body: string
}) {
  const access = describeSessionPlanAccess({ publishedAt, sessionStart, now, gps })
  return (
    <article data-testid={testId} className="rounded-xl border border-black/10 bg-white p-4">
      <p className="text-xs font-black text-apple-gray-500">{access.reminderDue ? '教練通知' : '學員看到的狀態'}</p>
      <h2 className="mt-1 text-lg font-black">{access.title}</h2>
      {access.reminderDue ? <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm font-bold leading-6 text-amber-950">{access.detail}</p> : <p className="mt-2 text-sm font-semibold leading-6 text-apple-gray-700">{access.detail}</p>}
      {access.studentVisible ? <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm font-bold leading-6 text-emerald-900">{body}</p> : <p className="mt-3 rounded-lg border border-dashed border-black/15 p-3 text-sm font-semibold text-apple-gray-500">訓練計劃內容未顯示</p>}
    </article>
  )
}

export default function SessionPlanPreview({ focus }: { focus: 'plan' | 'gps' }) {
  const [published, setPublished] = useState(focus === 'gps')
  const [body, setBody] = useState(sampleBody)
  const [clock, setClock] = useState<keyof typeof clocks>(focus === 'gps' ? 'hour' : 'early')
  const [gps, setGps] = useState<SessionPlanGps>(focus === 'gps' ? 'success' : 'idle')

  return (
    <div className="mx-auto grid max-w-3xl gap-4 px-4 py-4">
      {focus === 'plan' ? (
        <div data-testid="plan-rules" className="grid gap-4">
          <AccessCard testId="plan-before-hour" publishedAt="2026-12-10T01:00:00.000Z" now={clocks.early} gps="idle" body={sampleBody} />
          <AccessCard testId="plan-reminder" publishedAt={null} now={clocks.hour} gps="idle" body={sampleBody} />
          <AccessCard testId="plan-waiting-gps" publishedAt="2026-12-10T01:00:00.000Z" now={clocks.hour} gps="idle" body={sampleBody} />
        </div>
      ) : (
        <div data-testid="gps-rules" className="grid gap-4">
          <AccessCard testId="gps-success" publishedAt="2026-12-10T01:00:00.000Z" now={clocks.hour} gps="success" body={sampleBody} />
          <AccessCard testId="gps-failure" publishedAt="2026-12-10T01:00:00.000Z" now={clocks.hour} gps="failed" body={sampleBody} />
          <p className="rounded-lg bg-white p-4 text-sm font-semibold leading-6 text-apple-gray-700">定位失敗時沒有「我已到場」或手動打卡。官方到課仍只看教練逐一點選的代打，和這筆 GPS 無關。</p>
        </div>
      )}

      <section data-testid="plan-live" className="rounded-xl border border-black/10 bg-white p-4">
        <h2 className="text-lg font-black">{focus === 'plan' ? '教練試寫這堂計劃' : '改時間、發布與定位看看結果'}</h2>
        <p className="mt-1 text-xs font-semibold leading-5 text-apple-gray-500">範例課次是 12 月 11 日 19:00。下面只改這個畫面，不會寫入資料庫，也不會送出教練通知。</p>
        <label className="mt-3 block text-xs font-bold text-apple-gray-500">訓練計劃
          <textarea value={body} onChange={(event) => setBody(event.target.value)} className="apple-input mt-1 min-h-24 text-sm" maxLength={500} />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={published ? 'apple-button-primary min-h-11 px-4' : 'apple-button-outline min-h-11 px-4'} onClick={() => setPublished((current) => !current)}>{published ? '已發布，改回未發布' : '發布'}</button>
          {([['early', '開課前 2 小時'], ['hour', '開課前 1 小時'], ['during', '開課後 10 分鐘']] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={clock === value} className={clock === value ? 'min-h-11 rounded-full bg-black px-3 text-xs font-black text-white' : 'min-h-11 rounded-full border border-black/10 bg-white px-3 text-xs font-bold'} onClick={() => setClock(value)}>{label}</button>
          ))}
          {([['idle', '尚未打卡'], ['success', '定位成功'], ['failed', '定位失敗']] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={gps === value} className={gps === value ? 'min-h-11 rounded-full bg-black px-3 text-xs font-black text-white' : 'min-h-11 rounded-full border border-black/10 bg-white px-3 text-xs font-bold'} onClick={() => setGps(value)}>{label}</button>
          ))}
        </div>
        <div className="mt-4">
          <AccessCard testId="plan-live-result" publishedAt={published ? '2026-12-10T01:00:00.000Z' : null} now={clocks[clock]} gps={gps} body={body || '（尚未填寫）'} />
        </div>
      </section>
    </div>
  )
}
