'use client'

import { useEffect, useRef, useState } from 'react'
import { classPlanQueryDates, classSessionPlansFromPayload, coachPlanNoticeState, unpublishedClassPlanDraft, type ClassSessionPlan } from '@/lib/class-session-plan'
import { supabase } from '@/lib/supabase'

type PlanSession = {
  id: string
  courseName: string
  courseSeasonCourseId?: string
  sessionDate: string
  startTime: string
}

function sessionLoadKey(sessions: readonly PlanSession[]) {
  return sessions.map((session) => [session.id, session.courseSeasonCourseId ?? '', session.sessionDate, session.startTime].join('\u001f')).join('\u001e')
}

export default function ClassSessionPlanNotice({
  sessions,
  now,
  preview = false,
}: {
  sessions: PlanSession[]
  now: Date
  preview?: boolean
}) {
  const [plans, setPlans] = useState<ClassSessionPlan[]>([])
  const [localPublished, setLocalPublished] = useState<Record<string, boolean>>({})
  const [draft, setDraft] = useState('')
  const [draftSessionId, setDraftSessionId] = useState('')
  const [loadedKey, setLoadedKey] = useState('')
  const [message, setMessage] = useState('')
  const sessionsRef = useRef(sessions)
  sessionsRef.current = sessions
  const today = sessions.filter((session) => session.startTime)
  const loadKey = sessionLoadKey(today)
  const ready = preview || loadedKey === loadKey

  useEffect(() => {
    if (preview) return
    const rows = sessionsRef.current.filter((session) => session.startTime)
    let cancelled = false
    setLoadedKey((current) => current === loadKey ? current : '')
    async function load() {
      let nextPlans: ClassSessionPlan[] = []
      try {
        if (!rows.length) return
        const { data: { session: authSession } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
        const token = authSession?.access_token
        if (!token) return
        const groups = await Promise.all(classPlanQueryDates(rows).map(async (sessionDate) => {
          const response = await fetch(`/api/coach/class-plans?sessionDate=${sessionDate}`, {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!response.ok) return []
          return classSessionPlansFromPayload(await response.json().catch(() => ({})))
        }))
        nextPlans = groups.flat()
      } catch {
        nextPlans = []
      } finally {
        if (!cancelled) {
          setPlans(nextPlans)
          setLoadedKey(loadKey)
        }
      }
    }
    void load()
    return () => { cancelled = true }
  }, [preview, loadKey])

  if (!today.length || !ready) return null
  const view = coachPlanNoticeState({
    sessions: today,
    plans,
    now,
    localPublished,
    draft,
    draftSessionId,
  })

  async function publish(session: PlanSession) {
    const body = view.drafts[session.id] ?? unpublishedClassPlanDraft
    if (preview || !session.courseSeasonCourseId) {
      setLocalPublished((current) => ({ ...current, [session.id]: true }))
      setMessage(preview ? '這是介面預覽，不會寫入課表。學員仍要到上課前 1 小時或 GPS 打卡成功才看得到。' : '已標記為發布。')
      return
    }
    const { data: { session: authSession } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
    if (!authSession?.access_token) {
      setMessage('請先登入後再發布。課表沒有寫入。')
      return
    }
    const response = await fetch('/api/coach/class-plans', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authSession.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseSeasonCourseId: session.courseSeasonCourseId,
        sessionDate: session.sessionDate,
        startTime: session.startTime,
        title: session.courseName,
        body,
      }),
    })
    const payload = await response.json().catch(() => ({})) as { error?: string }
    if (!response.ok) {
      setMessage(payload.error || '發布失敗，課表沒有寫入。')
      return
    }
    setLocalPublished((current) => ({ ...current, [session.id]: true }))
    setMessage('已提前發布。學員要到上課前 1 小時，或 GPS 打卡成功後，才看得到。')
  }

  return (
    <div className="mb-4 space-y-3" data-testid="class-plan-notice">
      {view.reminders.map((session) => (
        <p key={session.id} role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-bold leading-6 text-amber-950">
          通知：{session.courseName} {session.startTime} 的訓練計劃還沒發布。請先寫好，學員仍要到上課前 1 小時才看得到。
        </p>
      ))}
      {today.slice(0, 1).map((session) => (
        <section key={session.id} className="rounded-2xl border border-black/10 bg-[#f7fbfa] p-4">
          <p className="text-xs font-black tracking-wide text-[#176b67]">本班訓練</p>
          <h3 className="mt-1 text-base font-black text-black">{session.courseName}</h3>
          <p className="mt-1 text-sm font-semibold leading-6 text-apple-gray-600">可以提前發布。學員在上課前 1 小時，或 GPS 打卡成功後，才看得到這份課表。</p>
          <label className="mt-3 block text-sm font-black">
            訓練內容
            <textarea value={view.drafts[session.id] ?? unpublishedClassPlanDraft} onChange={(event) => { setDraftSessionId(session.id); setDraft(event.target.value) }} rows={3} className="apple-input mt-2 min-h-20 text-base" />
          </label>
          <button type="button" disabled={Boolean(view.published[session.id])} onClick={() => void publish(session)} className="mt-3 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0d3b3a] px-4 text-sm font-black text-white disabled:opacity-50">
            {view.published[session.id] ? '已發布' : '提前發布'}
          </button>
        </section>
      ))}
      {message ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold leading-6 text-emerald-800">{message}</p> : null}
    </div>
  )
}
