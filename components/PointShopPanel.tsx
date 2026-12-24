'use client'

import { useEffect, useState } from 'react'
import { pointGifts, redemptionQueueLabel } from '@/lib/student-medals'
import { supabase } from '@/lib/supabase'

type RankRow = { rank: number; name: string; points: number; mine?: boolean }
type SampleOrder = { giftName: string; queue: string }

type SampleShop = {
  points: number
  ranking: RankRow[]
  className: string
  coachName: string
  coachIds: string[]
}

async function authHeaders() {
  const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
  if (!session?.access_token) return null
  return { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }
}

export default function PointShopPanel({ sample }: { sample?: SampleShop } = {}) {
  const [points, setPoints] = useState(0)
  const [spentLocal, setSpentLocal] = useState(0)
  const [rank, setRank] = useState<number | null>(null)
  const [ranking, setRanking] = useState<RankRow[]>([])
  const shownPoints = sample ? Math.max(0, sample.points - spentLocal) : points
  const shownRanking = sample?.ranking ?? ranking
  const shownRank = sample ? (sample.ranking.find((row) => row.mine)?.rank ?? null) : rank
  const [orders, setOrders] = useState<SampleOrder[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    if (sample) return
    let active = true
    void (async () => {
      const headers = await authHeaders()
      if (!headers) return
      const response = await fetch('/api/student/points', { cache: 'no-store', headers })
      const payload = await response.json().catch(() => ({})) as { points?: number; rank?: number; ranking?: RankRow[] }
      if (!active || !response.ok) return
      setPoints(payload.points ?? 0)
      setRank(payload.rank ?? null)
      setRanking(payload.ranking ?? [])
    })()
    return () => { active = false }
  }, [sample])

  async function redeem(slug: string) {
    const gift = pointGifts.find((item) => item.slug === slug)
    if (!gift) return
    setBusy(slug)
    setError('')
    setMessage('')
    try {
      if (sample) {
        if (shownPoints < gift.cost) throw new Error('積分還不夠兌換這項禮品。')
        const assignee = sample.coachIds.length ? 'coach' as const : 'super_admin' as const
        setSpentLocal((current) => current + gift.cost)
        setOrders((current) => [...current, {
          giftName: gift.name,
          queue: redemptionQueueLabel({ assignee, className: sample.className, coachName: sample.coachName }),
        }])
        setMessage(assignee === 'coach'
          ? '兌換單已進入班級教練的隊列。禮品於上課時線下交付，不經財務對帳。'
          : '這個班沒有可歸屬的教練，兌換單改由超級管理員安排。禮品線下交付，不經財務對帳。')
        return
      }
      const headers = await authHeaders()
      if (!headers) throw new Error('請先登入後再兌換。')
      const response = await fetch('/api/student/redemptions', {
        method: 'POST',
        headers,
        body: JSON.stringify({ giftSlug: slug }),
      })
      const payload = await response.json().catch(() => ({})) as { error?: string; message?: string }
      if (!response.ok) throw new Error(payload.error || '兌換沒有建立。')
      setMessage(payload.message || '兌換單已建立。')
      setPoints((current) => Math.max(0, current - gift.cost))
    } catch (redeemError) {
      setError(redeemError instanceof Error ? redeemError.message : '兌換沒有建立。')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-apple-blue">POINTS</p>
          <h3 className="mt-1 text-xl font-black text-black">積分與兌換</h3>
        </div>
        <p className="text-sm font-black">可用 {shownPoints} 分{shownRank ? ` · 第 ${shownRank} 名` : ''}</p>
      </div>
      <p className="text-sm leading-6 text-apple-gray-600">積分來自已解鎖的勳章，以及每次成功的 GPS 打卡 1 分。兌換不付款，也不進財務對帳。禮品由所屬班級的教練線下交付；沒有教練時改由超級管理員安排。</p>
      {shownRanking.length ? (
        <ol className="space-y-2" aria-label="積分排行">
          {shownRanking.slice(0, 5).map((row) => (
            <li key={`${row.rank}-${row.name}`} className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${row.mine ? 'bg-black text-white' : 'bg-apple-gray-100'}`}>
              <span className="font-black">{row.rank}. {row.name}</span>
              <span>{row.points} 分</span>
            </li>
          ))}
        </ol>
      ) : null}
      <ul className="grid gap-3 sm:grid-cols-3">
        {pointGifts.map((gift) => (
          <li key={gift.slug} className="rounded-xl border border-black/10 p-4">
            <p className="font-black">{gift.name}</p>
            <p className="mt-1 text-sm text-apple-gray-600">{gift.cost} 分 · {gift.note}</p>
            <button type="button" disabled={Boolean(busy) || shownPoints < gift.cost} onClick={() => void redeem(gift.slug)} className="apple-button-primary mt-3 min-h-11 w-full text-sm disabled:opacity-40">
              {busy === gift.slug ? '處理中…' : '兌換'}
            </button>
          </li>
        ))}
      </ul>
      {message ? <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold leading-6 text-emerald-900">{message}</p> : null}
      {error ? <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold leading-6 text-red-800">{error}</p> : null}
      {orders.length ? (
        <ul className="space-y-2" aria-label="本次兌換隊列">
          {orders.map((order) => <li key={`${order.giftName}-${order.queue}`} className="rounded-xl bg-apple-gray-100 p-3 text-sm"><span className="font-black">{order.giftName}</span> · {order.queue}</li>)}
        </ul>
      ) : null}
    </div>
  )
}
