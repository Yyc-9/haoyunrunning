'use client'

import { useState } from 'react'
import { raceResultNote } from '@/lib/student-medals'
import { supabase } from '@/lib/supabase'

export default function RaceResultUpload({ onPreview }: { onPreview?: (raceName: string, finishTime: string) => void } = {}) {
  const [raceName, setRaceName] = useState('')
  const [finishTime, setFinishTime] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMessage('')
    setError('')
    const note = raceResultNote(finishTime)
    if (!raceName.trim()) {
      setError('請填寫賽事名稱。')
      return
    }
    if (!note) {
      setError('完賽時間請用 1:23:45 這種格式。')
      return
    }
    if (onPreview) {
      onPreview(raceName.trim(), finishTime.trim())
      setMessage('範例成績已上傳，初次完賽勳章在這個預覽頁解鎖。沒有寫入正式資料。')
      setRaceName('')
      setFinishTime('')
      return
    }
    setBusy(true)
    try {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      if (!session?.access_token) throw new Error('請先登入後再上傳成績。')
      const response = await fetch('/api/student/races', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ race_name: raceName.trim(), finish_time: finishTime.trim(), source: 'custom', distance: '' }),
      })
      const payload = await response.json().catch(() => ({})) as { error?: string }
      if (!response.ok) throw new Error(payload.error || '成績上傳失敗。')
      setMessage('成績已上傳。初次完賽勳章會在條件成立時解鎖。')
      setRaceName('')
      setFinishTime('')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '成績上傳失敗。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="rounded-3xl bg-apple-gray-100 p-4">
      <p className="text-sm font-black text-apple-gray-900">上傳比賽成績</p>
      <p className="mt-1 text-sm leading-6 text-apple-gray-600">上傳完賽時間後可解鎖初次完賽。這沿用你的賽事紀錄，不會另外建立付款。</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
        <label className="block text-sm font-semibold">賽事名稱
          <input value={raceName} onChange={(event) => setRaceName(event.target.value)} className="apple-input mt-1 bg-white" placeholder="例如台北馬拉松" />
        </label>
        <label className="block text-sm font-semibold">完賽時間
          <input value={finishTime} onChange={(event) => setFinishTime(event.target.value)} className="apple-input mt-1 bg-white" placeholder="1:45:20" inputMode="numeric" />
        </label>
        <button type="submit" disabled={busy} className="apple-button-primary min-h-11 px-4 text-sm disabled:opacity-50">{busy ? '上傳中…' : '上傳成績'}</button>
      </div>
      {message ? <p className="mt-3 text-sm font-semibold text-emerald-800">{message}</p> : null}
      {error ? <p className="mt-3 text-sm font-semibold text-red-700">{error}</p> : null}
    </form>
  )
}
