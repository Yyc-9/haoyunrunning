'use client'

import { useLanguage } from '@/app/language-context'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, ChevronDown, Loader2, RefreshCw, ShieldCheck, UserRoundCheck, X } from 'lucide-react'
import type { AcceptanceTestPhase } from '@/lib/attendance-acceptance-test'
import { supabase } from '@/lib/supabase'
import AdminBulkCoachAttendance from '@/components/admin/AdminBulkCoachAttendance'
import { SHOW_COACH_COMPENSATION_UI } from '@/lib/coach-compensation-display'
import { dutyStatusBuckets, periodExpectedBreakdown, rowsForCoach, type DutyDrill } from '@/lib/coach-duty-summary'

export type DutyItem = {
  id: string
  seasonId: string
  seasonName: string
  courseName: string
  courseSeasonCourseId: string
  sessionDate: string
  startTime: string
  scheduledCoachId: string
  scheduledCoachName: string
  actualCoachId: string
  actualCoachName: string
  coachRole: string
  leaveStatus: 'none' | 'requested' | 'approved' | 'rejected'
  leaveReason: string
  recommendedSubstituteName: string
  substituteCoachId: string
  substituteCoachName: string
  substituteResponse: 'none' | 'pending' | 'accepted' | 'rejected'
  adminStatus: string
  adminReason: string
  attendanceState: string
  checkedInAt: string
  manualCorrection: boolean
  salaryStatusLabel?: string
  isCancelled: boolean
}

type CoachOption = { id: string; name: string; email: string }
type Audit = { assignment_id: string; action: string; reason: string; actor_profile_id: string; created_at: string }
type AcceptanceTest = {
  test: { dateLabel: string; timeLabel: string; timeZoneLabel: string }
  phase: AcceptanceTestPhase
  checkins: Array<{
    participantProfileId: string
    participantRole: 'coach' | 'student'
    checkedInAt: string
    name: string
    email: string
  }>
}

type CoachActionForm =
  | { kind: 'leave_review'; item: DutyItem; decision: 'approved' | 'rejected'; required: boolean }
  | { kind: 'assign_substitute'; item: DutyItem; required: boolean }
  | { kind: 'confirm_substitute'; item: DutyItem; emergency: boolean; required: boolean }

const attendanceLabel: Record<string, string> = {
  upcoming: '尚未開放', check_in_open: '待簽到', makeup_open: '待補簽', on_time: '簽到', late: '簽到', makeup: '補簽',
  not_checked_in: '未簽到待確認', substitute_absent: '未簽到待確認', cancelled: '本堂停課',
  missing_start_time: '請補齊開始時間', leave_approved: '已請假，待安排代班',
}

function auditLabel(action: string) {
  const labels: Record<string, string> = {
    review_leave: '請假核對',
    leave_approved: '核准請假',
    leave_rejected: '拒絕請假',
    admin_leave_requested: '管理員代提請假',
    leave_requested_for_admin: '請假待管理員安排',
    assign_substitute: '指定代班',
    substitute_assigned: '指定代班',
    admin_direct_substitute_invited: '管理員直接邀請代班',
    direct_substitute_invited: '原教練邀請代班',
    confirm_substitute: '確認代班',
    substitute_confirmed: '確認代班',
    emergency_substitute_confirmed: '緊急確認代班',
    substitute_accepted: '接受管理員代班',
    substitute_rejected: '拒絕管理員代班',
    direct_substitute_accepted: '接受直接代班',
    direct_substitute_rejected: '拒絕直接代班',
    admin_recorded_coach_checkin: '管理員補登簽到',
    coach_checked_in: '教練本人簽到',
    attendance_manually_corrected: '人工修正出勤',
    manual_correction: '人工修正出勤',
  }
  return labels[action] ?? '排班資料更新'
}

function taipeiYearMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit' }).formatToParts(new Date())
  return {
    year: parts.find((part) => part.type === 'year')?.value ?? String(new Date().getFullYear()),
    month: parts.find((part) => part.type === 'month')?.value ?? String(new Date().getMonth() + 1).padStart(2, '0'),
  }
}

function taipeiDateKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function formatDutyDate(value: string, withTime: boolean, language: string) {
  return new Intl.DateTimeFormat(language, { timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', weekday: withTime ? undefined : 'short', hour: withTime ? '2-digit' : undefined, minute: withTime ? '2-digit' : undefined }).format(new Date(withTime ? value : `${value}T12:00:00+08:00`))
}

async function accessToken() {
  const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
  if (!session?.access_token) throw new Error('登入狀態已失效，請重新登入。')
  return session.access_token
}

const dutyDrillLabels: Record<DutyDrill, string> = {
  checkedIn: '已簽到',
  late: '簽到',
  makeup: '補簽',
  missed: '未簽到',
  leave: '請假',
  awaitingSubstitute: '待班',
  substituteCompleted: '完成',
}

export default function AdminCoachDuty({ previewItems, previewCoaches, initialCoachId = 'all' }: { previewItems?: DutyItem[]; previewCoaches?: CoachOption[]; initialCoachId?: string } = {}) {
  const { language } = useLanguage()
  const formatDate = (value: string, withTime = false) => formatDutyDate(value, withTime, language)
  const currentPeriod = taipeiYearMonth()
  const [items, setItems] = useState<DutyItem[]>(previewItems ?? [])
  const [drill, setDrill] = useState<DutyDrill | null>(null)
  const [coaches, setCoaches] = useState<CoachOption[]>(previewCoaches ?? [])
  const [audits, setAudits] = useState<Audit[]>([])
  const [acceptanceTest, setAcceptanceTest] = useState<AcceptanceTest | null>(null)
  const [loading, setLoading] = useState(!previewItems)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [yearFilter, setYearFilter] = useState(currentPeriod.year)
  const [seasonFilter, setSeasonFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState(currentPeriod.month)
  const [courseFilter, setCourseFilter] = useState('all')
  const [coachFilter, setCoachFilter] = useState(initialCoachId)
  const [statusFilter, setStatusFilter] = useState('all')
  const [scheduleFilter, setScheduleFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState<'today' | 'pending' | 'all'>('today')
  const [substituteByItem, setSubstituteByItem] = useState<Record<string, string>>({})
  const [correctionItem, setCorrectionItem] = useState<DutyItem | null>(null)
  const [correctionState, setCorrectionState] = useState<'on_time' | 'late' | 'not_checked_in'>('not_checked_in')
  const [correctionReason, setCorrectionReason] = useState('')
  const correctionDialogRef = useRef<HTMLElement>(null)
  const [actionForm, setActionForm] = useState<CoachActionForm | null>(null)
  const [actionReason, setActionReason] = useState('')
  const actionDialogRef = useRef<HTMLElement>(null)

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/coach-duty', { cache: 'no-store', headers: { Authorization: `Bearer ${await accessToken()}` } })
      const payload = await response.json().catch(() => ({})) as { items?: DutyItem[]; coaches?: CoachOption[]; audits?: Audit[]; acceptanceTest?: AcceptanceTest; error?: string }
      if (!response.ok) throw new Error(payload.error || '讀取教練到課資料失敗。')
      setItems(payload.items ?? [])
      setCoaches(payload.coaches ?? [])
      setAudits(payload.audits ?? [])
      setAcceptanceTest(payload.acceptanceTest ?? null)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '讀取教練到課資料失敗。')
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [])

  useEffect(() => { if (previewItems) return; void load() }, [load, previewItems])
  useEffect(() => {
    if (previewItems) return
    const timer = window.setInterval(() => { void load(true) }, 120_000)
    return () => window.clearInterval(timer)
  }, [load, previewItems])
  useEffect(() => {
    if (!correctionItem) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusableElements = () => Array.from(
      correctionDialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      ) ?? []
    )
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setCorrectionItem(null)
        return
      }
      if (event.key !== 'Tab') return
      const focusable = focusableElements()
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.body.classList.add('admin-mobile-sheet-open')
    const frame = window.requestAnimationFrame(() => correctionDialogRef.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus())
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.body.classList.remove('admin-mobile-sheet-open')
      document.removeEventListener('keydown', handleKeyDown)
      window.requestAnimationFrame(() => previousFocus?.focus())
    }
  }, [correctionItem])

  useEffect(() => {
    if (!actionForm) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusableElements = () => Array.from(
      actionDialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      ) ?? []
    )
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setActionForm(null)
        setActionReason('')
        return
      }
      if (event.key !== 'Tab') return
      const focusable = focusableElements()
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.body.classList.add('admin-mobile-sheet-open')
    const frame = window.requestAnimationFrame(() => actionDialogRef.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus())
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.body.classList.remove('admin-mobile-sheet-open')
      document.removeEventListener('keydown', handleKeyDown)
      window.requestAnimationFrame(() => previousFocus?.focus())
    }
  }, [actionForm])

  const yearOptions = [...new Set([currentPeriod.year, ...items.map((item) => item.sessionDate.slice(0, 4))])].sort((a, b) => b.localeCompare(a))
  const periodItems = useMemo(() => items.filter((item) => {
    if (seasonFilter !== 'all' && item.seasonId !== seasonFilter) return false
    if (yearFilter !== 'all' && item.sessionDate.slice(0, 4) !== yearFilter) return false
    if (monthFilter !== 'all' && item.sessionDate.slice(5, 7) !== monthFilter) return false
    return true
  }), [items, monthFilter, yearFilter, seasonFilter])
  const coachRows = useMemo(() => rowsForCoach(periodItems, coachFilter), [coachFilter, periodItems])
  const expected = useMemo(() => periodExpectedBreakdown(coachRows), [coachRows])
  const buckets = useMemo(() => dutyStatusBuckets(coachRows), [coachRows])
  const selectedCoachName = coaches.find((coach) => coach.id === coachFilter)?.name ?? ''

  const courseOptions = [...new Map(items.map((item) => [item.courseSeasonCourseId, item.courseName])).entries()]
  const scheduledCoachesBySession = useMemo(() => {
    const grouped = new Map<string, Array<{ id: string; name: string; role: string }>>()
    for (const item of items) {
      const key = `${item.courseSeasonCourseId}:${item.sessionDate}`
      const coachesForSession = grouped.get(key) ?? []
      if (!coachesForSession.some((coach) => coach.id === item.scheduledCoachId)) {
        coachesForSession.push({ id: item.scheduledCoachId, name: item.scheduledCoachName, role: item.coachRole })
      }
      grouped.set(key, coachesForSession)
    }
    const roleOrder: Record<string, number> = { head_coach: 0, coach: 1, assistant: 2, substitute: 3 }
    return new Map([...grouped.entries()].map(([key, sessionCoaches]) => [
      key,
      sessionCoaches
        .sort((left, right) => (roleOrder[left.role] ?? 9) - (roleOrder[right.role] ?? 9) || left.name.localeCompare(right.name, 'zh-Hant'))
        .map((coach) => coach.name),
    ]))
  }, [items])

  const filtered = useMemo(() => items.filter((item) => {
    if (seasonFilter !== 'all' && item.seasonId !== seasonFilter) return false
    if (priorityFilter === 'today' && item.sessionDate !== taipeiDateKey()) return false
    const pending = item.adminStatus === 'pending'
      || item.substituteResponse === 'pending'
      || item.leaveStatus === 'requested'
      || (item.leaveStatus === 'approved' && !item.actualCoachId)
    if (priorityFilter === 'pending' && !pending) return false
    if (yearFilter !== 'all' && item.sessionDate.slice(0, 4) !== yearFilter) return false
    if (monthFilter !== 'all' && item.sessionDate.slice(5, 7) !== monthFilter) return false
    if (courseFilter !== 'all' && item.courseSeasonCourseId !== courseFilter) return false
    if (coachFilter !== 'all' && ![item.scheduledCoachId, item.actualCoachId, item.substituteCoachId].includes(coachFilter)) return false
    const isSubstitute = Boolean(item.substituteCoachId || item.coachRole === 'substitute' || (item.actualCoachId && item.actualCoachId !== item.scheduledCoachId))
    if (scheduleFilter === 'leave' && item.leaveStatus === 'none') return false
    if (scheduleFilter === 'substitute' && !isSubstitute) return false
    if (scheduleFilter === 'regular' && (item.leaveStatus !== 'none' || isSubstitute)) return false
    if (statusFilter === 'anomaly' && !['not_checked_in', 'substitute_absent', 'missing_start_time'].includes(item.attendanceState) && !(item.leaveStatus === 'approved' && !item.actualCoachId)) return false
    if (statusFilter === 'on_time' && item.attendanceState !== 'on_time' && item.attendanceState !== 'late') return false
    if (statusFilter !== 'all' && statusFilter !== 'anomaly' && statusFilter !== 'on_time' && item.attendanceState !== statusFilter) return false
    return true
  }), [coachFilter, courseFilter, items, monthFilter, priorityFilter, scheduleFilter, statusFilter, yearFilter, seasonFilter])
  const listed = drill ? buckets[drill] : filtered

  async function action(id: string, body: Record<string, unknown>) {
    if (previewItems) {
      setMessage('這是介面預覽，不會寫入出勤資料。')
      return false
    }
    setSaving(id)
    setError('')
    setMessage('')
    try {
      const response = await fetch('/api/admin/coach-duty', { method: 'PATCH', headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/json' }, body: JSON.stringify({ assignmentId: id, ...body }) })
      const payload = await response.json().catch(() => ({})) as { error?: string; message?: string }
      if (!response.ok) throw new Error(payload.error || '更新失敗。')
      setMessage(payload.message || '資料已更新。')
      await load()
      return true
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : '更新失敗。')
      return false
    } finally {
      setSaving('')
    }
  }

  function courseHasStarted(item: DutyItem) {
    if (!item.startTime) return false
    const timestamp = new Date(`${item.sessionDate}T${item.startTime}:00+08:00`).getTime()
    return Number.isFinite(timestamp) && timestamp <= Date.now()
  }

  function openActionForm(form: CoachActionForm) {
    setActionForm(form)
    setActionReason('')
    setError('')
  }

  async function submitActionForm() {
    if (!actionForm) return
    const reason = actionReason.trim()
    if (actionForm.required && !reason) {
      setError('請填寫原因。')
      return
    }

    const body = actionForm.kind === 'leave_review'
      ? { action: 'review_leave', decision: actionForm.decision, reason }
      : actionForm.kind === 'assign_substitute'
        ? { action: 'assign_substitute', substituteCoachId: substituteByItem[actionForm.item.id] || actionForm.item.substituteCoachId, reason }
        : { action: 'confirm_substitute', emergency: actionForm.emergency, reason }
    const saved = await action(actionForm.item.id, body)
    if (saved) {
      setActionForm(null)
      setActionReason('')
    }
  }

  function openCorrection(item: DutyItem) {
    setCorrectionItem(item)
    setCorrectionState(item.attendanceState === 'on_time' || item.attendanceState === 'late' || item.attendanceState === 'makeup' ? 'on_time' : 'not_checked_in')
    setCorrectionReason('')
    setError('')
  }

  async function saveCorrection() {
    if (!correctionItem) return
    const reason = correctionReason.trim()
    if (!reason) {
      setError('人工修正必須填寫原因。')
      return
    }
    const saved = await action(correctionItem.id, { action: 'manual_correction', attendanceState: correctionState, reason })
    if (saved) {
      setCorrectionItem(null)
      setCorrectionReason('')
    }
  }

  return (
    <>
      <details open className="group border-b border-black/10 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5"><div><div className="flex flex-wrap items-center gap-2"><UserRoundCheck className="h-5 w-5" /><h2 className="text-lg font-black">教練簽到、請假與代班</h2><span className="rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-black text-orange-800">待處理 {periodItems.filter((item) => item.adminStatus === 'pending').length}</span><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-black text-blue-800">代班待回覆 {periodItems.filter((item) => item.adminStatus === 'not_required' && item.substituteResponse === 'pending').length}</span><span className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-black text-red-800">異常 {periodItems.filter((item) => ['not_checked_in', 'substitute_absent', 'missing_start_time'].includes(item.attendanceState) || (item.leaveStatus === 'approved' && !item.actualCoachId)).length}</span></div><p className="mt-1 text-sm text-apple-gray-600">原教練可直接邀請代班；受邀教練接受後立即生效，管理員保留查看與修正權限。</p></div><ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" /></summary>
      <div className="border-t border-black/10 p-4 sm:p-5">
        <div className="mb-4 rounded-lg bg-blue-50 p-3"><p className="text-sm font-bold">學員出勤與跨班補課核對</p><p className="mt-1 text-xs leading-5">查看學員自主簽到、教練現場點名及補課來源。管理員可核對全部班級，但不能冒充學員自主簽到。</p><Link href="/coach/attendance" className="apple-button-outline mt-3 inline-flex min-h-11 items-center px-4 text-sm">開啟課程出勤核對</Link></div>
        {acceptanceTest && acceptanceTest.phase !== 'hidden' ? (
          <details open className="mb-4 overflow-hidden rounded-xl border border-blue-200 bg-blue-50">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white"><ShieldCheck className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-black text-blue-700">網站驗收測試</p>
                  <p className="text-sm font-black text-blue-950">{acceptanceTest.test.dateLabel} · {acceptanceTest.test.timeLabel}（{acceptanceTest.test.timeZoneLabel}）</p>
                </div>
              </div>
              <div className="flex gap-2 text-xs font-black">
                <span className="rounded-full bg-white px-3 py-1.5 text-blue-800">教練 {acceptanceTest.checkins.filter((item) => item.participantRole === 'coach').length}</span>
                <span className="rounded-full bg-white px-3 py-1.5 text-blue-800">學員 {acceptanceTest.checkins.filter((item) => item.participantRole === 'student').length}</span>
              </div>
            </summary>
            <div className="border-t border-blue-200 p-4">
              <p className="mb-3 text-xs font-semibold leading-5 text-blue-800">測試期間每 30 秒自動更新；這些紀錄不會進入正式出勤、點名或季度統計。</p>
              {acceptanceTest.checkins.length ? (
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {acceptanceTest.checkins.map((item) => (
                    <div key={`${item.participantRole}:${item.participantProfileId}`} className="flex items-center gap-2 rounded-lg bg-white p-3 text-xs">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <div className="min-w-0">
                        <p className="truncate font-black text-black">{item.name} · {item.participantRole === 'coach' ? '教練' : '學員'}</p>
                        <p className="truncate font-semibold text-apple-gray-500">{formatDate(item.checkedInAt, true)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="rounded-lg border border-dashed border-blue-200 bg-white p-6 text-center text-sm font-semibold text-blue-700">尚未有人完成測試簽到。</p>}
            </div>
          </details>
        ) : null}
        <div data-testid="admin-duty-stats" className="rounded-lg border border-black/10 bg-white p-3">
          <p className="text-xs font-black text-apple-gray-500">期間應到{selectedCoachName ? ` · ${selectedCoachName}` : ' · 全部教練'}</p>
          <p className="mt-1 text-2xl font-black text-black">{expected.expected} <span className="text-sm font-bold text-apple-gray-600">節應到</span> <span className="ml-3 text-2xl">{expected.attended}</span> <span className="text-sm font-bold text-apple-gray-600">節實到</span></p>
          <p className="mt-1 text-xs font-semibold leading-5 text-apple-gray-600">課表 {expected.timetable} 節，扣請假 {expected.leaveSessions}、代班 {expected.substituteSessions}。教練到課率 {expected.rate === null ? '—' : `${Math.round(expected.rate * 100)}%`}，和學員到課率分開。每位教練只算自己被排到的節；代班被拒絕的節算回原教練。</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['checkedIn', 'makeup', 'missed', 'leave'] as const).map((key) => (
            <button key={key} type="button" aria-pressed={drill === key} onClick={() => setDrill((current) => current === key ? null : key)} className={drill === key ? 'min-h-16 rounded-lg border-2 border-black bg-white p-3 text-left' : 'min-h-16 rounded-lg border border-black/10 bg-apple-gray-50 p-3 text-left'}>
              <p className={`text-xl font-black ${key === 'checkedIn' ? 'text-emerald-700' : key === 'makeup' ? 'text-indigo-800' : key === 'leave' ? 'text-orange-700' : 'text-amber-700'}`}>{buckets[key].length}</p>
              <p className="mt-1 text-[11px] font-bold text-apple-gray-500">{dutyDrillLabels[key]}{key === 'missed' ? ' · 含代班未簽到' : ''}</p>
            </button>
          ))}
        </div>
        {buckets.makeup.length ? (
          <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3" data-testid="admin-coach-makeup-list">
            <p className="text-xs font-black text-indigo-900">補簽紀錄 · {buckets.makeup.length} 筆</p>
            <ul className="mt-2 space-y-1 text-xs font-semibold text-indigo-950">
              {buckets.makeup.map((item) => <li key={item.id}>{item.actualCoachName || item.scheduledCoachName} · {item.courseName} · 上課 {formatDate(item.sessionDate)} · 補簽 {item.checkedInAt ? formatDate(item.checkedInAt, true) : '時間未記錄'}</li>)}
            </ul>
          </div>
        ) : <p className="mt-3 text-xs font-semibold text-apple-gray-500">目前沒有教練補簽。</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-black text-apple-gray-500">小標籤</span>
          {(['awaitingSubstitute', 'substituteCompleted'] as const).map((key) => (
            <button key={key} type="button" aria-pressed={drill === key} onClick={() => setDrill((current) => current === key ? null : key)} className={drill === key ? 'inline-flex min-h-11 items-center rounded-full bg-black px-3 text-xs font-black text-white' : key === 'awaitingSubstitute' ? 'inline-flex min-h-11 items-center rounded-full bg-amber-50 px-3 text-xs font-black text-amber-800' : 'inline-flex min-h-11 items-center rounded-full bg-blue-50 px-3 text-xs font-black text-blue-800'}>{dutyDrillLabels[key]} {buckets[key].length}</button>
          ))}
        </div>
        {drill ? <p className="mt-3 text-sm font-bold text-apple-gray-700">正在查看{dutyDrillLabels[drill]} {buckets[drill].length} 筆課次。<button type="button" onClick={() => setDrill(null)} className="ml-2 underline">回到原列表</button></p> : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-apple-gray-500">資料會每 45 秒自動更新；需要立即核對時可手動刷新。</p>
          <button type="button" onClick={() => void load()} disabled={loading} className="apple-button-outline gap-2 px-4 py-2 text-xs disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />刷新教練出勤</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="優先篩選">
          <span className="mr-1 text-xs font-black text-apple-gray-500">優先查看</span>
          {([['today', '今天'], ['pending', '待處理'], ['all', '全部']] as const).map(([value, label]) => <button type="button" key={value} onClick={() => setPriorityFilter(value)} className={priorityFilter === value ? 'min-h-11 rounded-full bg-black px-4 py-2 text-xs font-black text-white' : 'min-h-11 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-bold text-apple-gray-700'} aria-pressed={priorityFilter === value}>{label}</button>)}
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-[120px_130px_1fr_1fr_170px_150px]">
          <select value={seasonFilter} onChange={event => { setSeasonFilter(event.target.value); setYearFilter('all'); setMonthFilter('all'); setPriorityFilter('all'); setCourseFilter('all') }} className="apple-input" aria-label={language === 'en' ? 'Season filter' : '季度篩選'}>
            <option value="all">{language === 'en' ? 'All seasons' : '全部季度'}</option>
            {[...new Map(items.map(item => [item.seasonId, item.seasonName])).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)} className="apple-input" aria-label="年份篩選">
            <option value="all">全部年份</option>
            {yearOptions.map((year) => <option key={year} value={year}>{language === 'en' ? year : `${year} 年`}</option>)}
          </select>
          <select value={monthFilter} onChange={(event) => setMonthFilter(event.target.value)} className="apple-input" aria-label="月份篩選">
            <option value="all">全部月份</option>
            {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0')).map((month) => <option key={month} value={month}>{language === 'en' ? new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, Number(month) - 1, 1))) : `${Number(month)} 月`}</option>)}
          </select>
          <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} className="apple-input"><option value="all">全部課程</option>{courseOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <select value={coachFilter} onChange={(event) => setCoachFilter(event.target.value)} className="apple-input"><option value="all">全部教練</option>{coaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}</option>)}</select>
          <select value={scheduleFilter} onChange={(event) => setScheduleFilter(event.target.value)} className="apple-input"><option value="all">全部排班</option><option value="leave">只看請假</option><option value="substitute">只看代班</option><option value="regular">原定出勤</option></select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="apple-input"><option value="all">全部狀態</option><option value="anomaly">只看異常</option><option value="on_time">簽到</option><option value="makeup">補簽</option><option value="not_checked_in">未簽到待確認</option><option value="substitute_absent">未簽到待確認（代班）</option><option value="missing_start_time">未設定時間</option></select>
        </div>
        {previewItems ? null : <AdminBulkCoachAttendance key={[seasonFilter, yearFilter, monthFilter, courseFilter, coachFilter, scheduleFilter, statusFilter, priorityFilter].join(':')} assignmentIds={listed.map(item => item.id)} onSaved={load} />}
        {error ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-bold text-emerald-700">{message}</p> : null}
        <div className="mt-4 space-y-2">
          {loading && !items.length ? <p className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></p> : listed.map((item) => {
            const latestAudit = audits.find((audit) => audit.assignment_id === item.id)
            const anomaly = ['not_checked_in', 'substitute_absent', 'missing_start_time'].includes(item.attendanceState) || (item.leaveStatus === 'approved' && !item.actualCoachId)
            const scheduledCoachNames = scheduledCoachesBySession.get(`${item.courseSeasonCourseId}:${item.sessionDate}`) ?? [item.scheduledCoachName]
            const isDirectInvitation = item.adminStatus === 'not_required' && Boolean(item.substituteCoachId)
            const isDirectSubstituteActive = isDirectInvitation
              && item.substituteResponse === 'accepted'
              && item.actualCoachId === item.substituteCoachId
            return <details key={item.id} className={`rounded-lg border ${anomaly ? 'border-red-200 bg-red-50/40' : 'border-black/10 bg-white'}`}><summary className={`grid cursor-pointer list-none gap-2 p-3 text-sm ${SHOW_COACH_COMPENSATION_UI ? 'md:grid-cols-[140px_minmax(0,1.3fr)_minmax(0,1.35fr)_minmax(0,1fr)_140px_130px]' : 'md:grid-cols-[140px_minmax(0,1.3fr)_minmax(0,1.35fr)_minmax(0,1fr)_140px]'} md:items-center`}><span className="font-black">{formatDate(item.sessionDate)} {item.startTime || '未設定'}</span><span className="truncate font-bold">{item.courseName}</span><span className="break-words leading-5">原定：{scheduledCoachNames.join('、')}</span><span className="truncate">實際：{item.actualCoachName || '待安排'}</span><span className={`font-black ${anomaly ? 'text-red-700' : item.attendanceState === 'makeup' ? 'text-indigo-800' : item.attendanceState === 'on_time' || item.attendanceState === 'late' ? 'text-emerald-700' : 'text-apple-gray-700'}`}>{attendanceLabel[item.attendanceState] || item.attendanceState}</span>{SHOW_COACH_COMPENSATION_UI ? <span className="text-xs font-bold text-violet-700">{item.salaryStatusLabel}</span> : null}</summary><div className="border-t border-black/10 p-4">
              <div className="grid gap-2 text-xs font-semibold text-apple-gray-600 sm:grid-cols-2 lg:grid-cols-4"><p>本筆原定教練：{item.scheduledCoachName}</p><p>角色：{item.coachRole === 'substitute' ? '代班教練' : item.coachRole === 'head_coach' ? '主教練' : item.coachRole === 'assistant' ? '助教' : '教練'}</p><p>排班：{isDirectSubstituteActive ? '代班已接受並生效' : isDirectInvitation && item.substituteResponse === 'pending' ? '原教練已邀請，待代班回覆' : isDirectInvitation && item.substituteResponse === 'rejected' ? '代班已拒絕，待重新邀請' : item.leaveStatus === 'requested' ? '請假待核對' : item.leaveStatus === 'approved' ? '請假已核准' : item.leaveStatus === 'rejected' ? '請假已拒絕' : '原定排班'}</p><p>代班：{item.substituteCoachName ? (language === 'en' ? `${item.substituteCoachName} (${item.substituteResponse === 'accepted' ? 'Accepted' : item.substituteResponse === 'rejected' ? 'Declined' : 'Awaiting reply'})` : `${item.substituteCoachName}（${item.substituteResponse === 'accepted' ? '已接受' : item.substituteResponse === 'rejected' ? '已拒絕' : '待回覆'}）`) : '未安排'}</p><p>簽到：{item.checkedInAt ? `${formatDate(item.checkedInAt, true)}${item.attendanceState === 'makeup' ? (language === 'en' ? ' (Makeup)' : '（補簽）') : item.manualCorrection ? (language === 'en' ? ' (Manually corrected)' : '（人工修正）') : ''}` : '尚無記錄'}</p></div>
              {item.leaveReason ? <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs font-bold text-amber-800">請假原因：<span translate="no">{item.leaveReason}</span>{item.recommendedSubstituteName ? <span>{language === 'en' ? ' | Invited by original coach: ' : '｜原教練邀請：'}<span translate="no">{item.recommendedSubstituteName}</span></span> : null}</p> : null}
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {item.leaveStatus === 'requested' && !isDirectInvitation ? <><button type="button" disabled={saving === item.id} onClick={() => openActionForm({ kind: 'leave_review', item, decision: 'approved', required: false })} className="min-h-11 rounded-lg bg-black px-3 py-2.5 text-xs font-bold text-white">核准請假</button><button type="button" disabled={saving === item.id} onClick={() => openActionForm({ kind: 'leave_review', item, decision: 'rejected', required: true })} className="min-h-11 rounded-lg border border-red-200 bg-white px-3 py-2.5 text-xs font-bold text-red-700">拒絕請假</button></> : null}
                {item.leaveStatus === 'approved' || item.leaveStatus === 'requested' ? <><select value={substituteByItem[item.id] ?? item.substituteCoachId} onChange={(event) => setSubstituteByItem((current) => ({ ...current, [item.id]: event.target.value }))} className="apple-input min-h-11 py-2 text-xs"><option value="">選擇代班教練</option>{coaches.filter((coach) => coach.id !== item.scheduledCoachId).map((coach) => <option key={coach.id} value={coach.id}>{coach.name}</option>)}</select><button type="button" disabled={!substituteByItem[item.id] && !item.substituteCoachId} onClick={() => openActionForm({ kind: 'assign_substitute', item, required: courseHasStarted(item) })} className="min-h-11 rounded-lg border border-black/10 bg-white px-3 py-2.5 text-xs font-bold">指定／更換代班</button></> : null}
                {item.substituteResponse === 'accepted' && !isDirectSubstituteActive ? <button type="button" onClick={() => openActionForm({ kind: 'confirm_substitute', item, emergency: false, required: false })} className="min-h-11 rounded-lg bg-blue-700 px-3 py-2.5 text-xs font-bold text-white">最終確認代班</button> : null}
                {item.substituteCoachId && item.substituteResponse !== 'accepted' ? <button type="button" onClick={() => openActionForm({ kind: 'confirm_substitute', item, emergency: true, required: true })} className="min-h-11 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-800">緊急確認代班</button> : null}
                <button type="button" onClick={() => openCorrection(item)} className="rounded-lg border border-black/10 bg-white px-3 py-2.5 text-xs font-bold">人工修正出勤</button>
              </div>
              {latestAudit ? <p className="mt-3 text-[11px] font-semibold text-apple-gray-500">最近稽核：{auditLabel(latestAudit.action)} · {formatDate(latestAudit.created_at, true)}{latestAudit.reason ? <span translate="no">{` · ${latestAudit.reason}`}</span> : null}</p> : null}
            </div></details>
          })}
          {!loading && !listed.length ? <p className="rounded-lg border border-dashed border-black/15 p-8 text-center text-sm font-semibold text-apple-gray-500">目前沒有符合篩選條件的課次。</p> : null}
        </div>
        {SHOW_COACH_COMPENSATION_UI ? <p className="mt-4 rounded-lg bg-violet-50 p-3 text-xs font-bold leading-5 text-violet-800">課酬目前只預留事實來源與狀態欄位，所有課次統一顯示「待設定課酬」；尚未啟用金額、扣薪、結算或付款。</p> : null}
      </div>
      </details>
      {actionForm ? (
        <div className="fixed inset-0 z-[125] flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="coach-action-title" onMouseDown={(event) => { if (event.target === event.currentTarget) { setActionForm(null); setActionReason('') } }}>
          <section ref={actionDialogRef} className="admin-coach-action-sheet w-full max-w-xl rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="coach-action-title" className="text-xl font-black text-apple-gray-900">{actionForm.kind === 'leave_review' ? (actionForm.decision === 'approved' ? '核准請假' : '拒絕請假') : actionForm.kind === 'assign_substitute' ? '指定／更換代班' : actionForm.emergency ? '緊急確認代班' : '最終確認代班'}</h2>
                <p className="mt-1 text-xs leading-5 text-apple-gray-500">{actionForm.item.courseName} · {formatDate(actionForm.item.sessionDate)} {actionForm.item.startTime || '未設定'}</p>
              </div>
              <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-apple-gray-600 hover:bg-apple-gray-100" aria-label="關閉操作視窗" onClick={() => { setActionForm(null); setActionReason('') }}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-apple-gray-50 p-3 text-xs">
                <p><span className="block text-apple-gray-400">原定教練</span><strong className="mt-1 block text-apple-gray-900">{actionForm.item.scheduledCoachName || '待安排'}</strong></p>
                <p><span className="block text-apple-gray-400">目前代班</span><strong className="mt-1 block text-apple-gray-900">{actionForm.item.substituteCoachName || '尚未指定'}</strong></p>
              </div>
              {actionForm.kind === 'assign_substitute' ? <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">請先在課次卡片選擇代班教練，再回到這裡確認指定。</p> : null}
              <label className="grid gap-1.5"><span className="text-xs font-bold text-apple-gray-500">操作說明{actionForm.required ? ' *' : '（可留空）'}</span><textarea value={actionReason} onChange={(event) => { setActionReason(event.target.value); if (error) setError('') }} className="min-h-24 w-full rounded-xl border border-black/10 px-3 py-3 text-sm outline-none focus:border-[#1597a8] focus:ring-4 focus:ring-[#1597a8]/10" placeholder={actionForm.required ? '請填寫原因' : '可補充這次處理的原因'} /></label>
              {actionForm.required ? <p className="text-xs leading-5 text-amber-700">這項處理需要留下原因，方便日後核對。</p> : null}
              {error ? <p className="rounded-xl bg-red-50 p-3 text-xs font-bold leading-5 text-red-700" role="alert">{error}</p> : null}
              <p className="rounded-xl bg-[#eef4f5] p-3 text-xs leading-5 text-[#4c656e]">儲存後會保留操作人、時間與原因，方便日後追查。</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-black/10 pt-3"><button type="button" className="min-h-11 rounded-xl border border-black/10 bg-white px-3 text-sm font-bold" onClick={() => { setActionForm(null); setActionReason('') }}>取消</button><button type="button" className="min-h-11 rounded-xl bg-black px-3 text-sm font-bold text-white disabled:opacity-40" disabled={saving === actionForm.item.id || (actionForm.kind === 'assign_substitute' && !(substituteByItem[actionForm.item.id] || actionForm.item.substituteCoachId))} onClick={() => void submitActionForm()}>{saving === actionForm.item.id ? '儲存中…' : actionForm.kind === 'leave_review' ? (actionForm.decision === 'approved' ? '確認核准' : '確認拒絕') : actionForm.kind === 'assign_substitute' ? '確認指定' : actionForm.emergency ? '確認緊急代班' : '確認代班'}</button></div>
          </section>
        </div>
      ) : null}
      {correctionItem ? (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="coach-correction-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setCorrectionItem(null) }}>
          <section ref={correctionDialogRef} className="admin-coach-action-sheet w-full max-w-xl rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3"><div><h2 id="coach-correction-title" className="text-xl font-black text-apple-gray-900">人工修正出勤</h2><p className="mt-1 text-xs leading-5 text-apple-gray-500">{correctionItem.courseName} · {formatDate(correctionItem.sessionDate)} {correctionItem.startTime || '未設定'}</p></div><button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-apple-gray-600 hover:bg-apple-gray-100" aria-label="關閉人工修正" onClick={() => setCorrectionItem(null)}><X className="h-5 w-5" /></button></div>
            <div className="grid gap-3">
              <fieldset><legend className="mb-2 text-xs font-bold text-apple-gray-500">簽到結果</legend><div className="grid grid-cols-2 gap-2">{([['on_time', '簽到'], ['not_checked_in', '未到']] as const).map(([value, label]) => <button type="button" aria-pressed={correctionState === value} key={value} className={correctionState === value ? 'min-h-11 rounded-xl border border-[#0c7887] bg-[#edf8f7] px-2 text-xs font-black text-[#0c7887]' : 'min-h-11 rounded-xl border border-black/10 bg-white px-2 text-xs font-black text-apple-gray-700'} onClick={() => setCorrectionState(value)}>{label}</button>)}</div></fieldset>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-apple-gray-50 p-3 text-xs"><p><span className="block text-apple-gray-400">實際到課教練</span><strong className="mt-1 block text-apple-gray-900">{correctionItem.actualCoachName || correctionItem.scheduledCoachName || '待安排'}</strong></p><p><span className="block text-apple-gray-400">目前簽到時間</span><strong className="mt-1 block text-apple-gray-900">{correctionItem.checkedInAt ? formatDate(correctionItem.checkedInAt, true) : '尚無記錄'}</strong></p>{SHOW_COACH_COMPENSATION_UI ? <p><span className="block text-apple-gray-400">薪資狀態</span><strong className="mt-1 block text-apple-gray-900">{correctionItem.salaryStatusLabel}</strong></p> : null}</div>
              <label className="grid gap-1.5"><span className="text-xs font-bold text-apple-gray-500">管理員修正原因 *</span><textarea value={correctionReason} onChange={(event) => { setCorrectionReason(event.target.value); if (error) setError('') }} className="min-h-24 w-full rounded-xl border border-black/10 px-3 py-3 text-sm outline-none focus:border-[#1597a8] focus:ring-4 focus:ring-[#1597a8]/10" placeholder="請說明為何需要人工修正" /></label>
              {error ? <p className="rounded-xl bg-red-50 p-3 text-xs font-bold leading-5 text-red-700" role="alert">{error}</p> : null}
              <p className="rounded-xl bg-[#eef4f5] p-3 text-xs leading-5 text-[#4c656e]">儲存後會保留操作人、時間與原因，方便日後追查。</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-black/10 pt-3"><button type="button" className="min-h-11 rounded-xl border border-black/10 bg-white px-3 text-sm font-bold" onClick={() => setCorrectionItem(null)}>取消</button><button type="button" className="min-h-11 rounded-xl bg-black px-3 text-sm font-bold text-white disabled:opacity-40" disabled={saving === correctionItem.id} onClick={() => void saveCorrection()}>{saving === correctionItem.id ? '儲存中…' : '儲存簽到'}</button></div>
          </section>
        </div>
      ) : null}
    </>
  )
}
