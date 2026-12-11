'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type QueueItem = {
  id: string
  giftName: string
  studentName: string
  className: string
  assignee: 'coach' | 'super_admin'
  status: string
}

export default function CoachPointQueue() {
  const [items, setItems] = useState<QueueItem[] | null>(null)
  const [ready, setReady] = useState(true)

  useEffect(() => {
    let active = true
    void (async () => {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      if (!session?.access_token) return
      const response = await fetch('/api/coach/point-redemptions', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const payload = await response.json().catch(() => ({})) as { ready?: boolean; redemptions?: QueueItem[] }
      if (!active || !response.ok) return
      setReady(payload.ready !== false)
      setItems(payload.redemptions ?? [])
    })()
    return () => { active = false }
  }, [])

  if (items === null) return null
  return (
    <section className="mb-6 rounded-lg border border-black/10 bg-white p-4 shadow-sm sm:p-6">
      <p className="text-xs font-bold text-apple-blue">GIFT QUEUE</p>
      <h2 className="mt-1 text-xl font-black">積分兌換隊列</h2>
      <p className="mt-2 text-sm leading-6 text-apple-gray-600">只顯示你負責的班級。沒有教練的兌換單只出現在超級管理員隊列。禮品線下交付，不進財務對帳。</p>
      {!ready ? <p className="mt-4 text-sm text-apple-gray-600">兌換隊列尚未啟用，目前沒有訂單。</p> : null}
      {ready && items.length === 0 ? <p className="mt-4 text-sm text-apple-gray-600">你的隊列目前是空的。</p> : null}
      <ul className="mt-4 space-y-2">
        {items.filter((item) => item.status === 'queued').map((item) => (
          <li key={item.id} className="rounded-xl bg-apple-gray-100 p-3 text-sm">
            <span className="font-black">{item.studentName}</span> · {item.giftName}
            <span className="mt-1 block text-apple-gray-600">{item.assignee === 'super_admin' ? '超級管理員兜底' : item.className || '所屬班級'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
