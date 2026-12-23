'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/app/language-context'
import { AlertTriangle, Ban, CalendarCheck2, Check, CircleMinus, Clock3, Loader2, Phone, RotateCcw, Save, UsersRound } from 'lucide-react'
import CoachSubNav from '@/components/CoachSubNav'
import AttendanceTermView from '@/components/AttendanceTermView'
import AttendanceEditorPanel from '@/components/AttendanceEditorPanel'
import { isFinalizedLeave, type CoachLeaveOption, type CourseAttendanceStatus, type CourseMakeupRequest } from '@/lib/course-attendance'
import CoachLeaveDialog, { type CoachLeaveChoice } from '@/components/CoachLeaveDialog'
import { supabase } from '@/lib/supabase'
import { attendanceVerification, type StudentCheckin } from '@/lib/student-checkin'
import { STUDENT_GPS_CHECKIN_ENABLED } from '@/lib/class-session-features'
import { noteForCoachMark, studentOfficialRate } from '@/lib/attendance-mark'
import { isEnrollmentInAttendanceSession } from '@/lib/coach-attendance-access'
import { attendanceCourseOptionSuffix, attendanceSeasonCaption, isCarryoverSeasonStatus, pickAttendanceFocus } from '@/lib/coach-workspace-focus'
import { coachAttendanceStartTime, coachDutyWindow } from '@/lib/coach-duty-policy'
import { APP_TIME_ZONE_LABEL } from '@/lib/app-time'

type AttendanceDraftStatus = CourseAttendanceStatus | 'unmarked'
type AttendanceFilter = CourseAttendanceStatus | 'makeup' | 'unmarked'

type AttendanceCourse = {
  seasonId: string
  seasonName: string
  seasonCode?: string
  seasonStatus?: string
  isCurrentSeason?: boolean
  lastClassDate?: string
  courseSeasonCourseId: string
  courseSlug: string
  courseName: string
  weekday: string
  location: string
  meetingPoint: string
  startTime?: string
  classTime?: string
  sessionDates: string[]
}

type Enrollment = {
  id: string
  season_id: string
  course_season_course_id: string
  course_slug: string
  home_course_name: string
  name: string
  email: string
  status: string
  billing_start_session_date: string | null
  prior_attendance_claimed: boolean
  attendance_verification_status: string
  emergency_contact_name: string
  emergency_contact_phone: string
}

type AttendanceRecord = {
  id: string
  course_season_course_id: string
  session_date: string
  enrollment_id: string
  status: CourseAttendanceStatus
  note: string
  marked_at: string
  updated_at: string
}

type SessionCancellation = {
  id: string
  course_season_course_id: string
  session_date: string
  reason: string
  cancelled_by: string
  cancelled_at: string
}

export type AttendancePayload = {
  courses?: AttendanceCourse[]
  focus?: { courseId?: string; sessionDate?: string; seasonId?: string }
  includesEveryOperatingClass?: boolean
  enrollments?: Enrollment[]
  attendance?: AttendanceRecord[]
  checkins?: StudentCheckin[]
  makeups?: CourseMakeupRequest[]
  cancellations?: SessionCancellation[]
  error?: string
  message?: string
}

type DraftRow = { status: AttendanceDraftStatus; note: string }

const statusOptions: Array<{ value: CourseAttendanceStatus; label: string; icon: typeof Check; tone: string }> = [
  { value: 'present', label: '到課', icon: Check, tone: 'border-emerald-600 bg-emerald-600 text-white' },
  { value: 'excused', label: '請假', icon: Clock3, tone: 'border-amber-500 bg-amber-50 text-amber-800' },
  { value: 'deducted', label: '已扣除', icon: CircleMinus, tone: 'border-black bg-black text-white' },
]

function taipeiDateKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function formatSessionDate(date: string, language: string) {
  if (!date) return '尚未選擇課次'
  return new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Taipei',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(`${date}T12:00:00+08:00`))
}

function defaultSessionDate(course: AttendanceCourse | undefined) {
  if (!course) return ''
  const today = taipeiDateKey()
  return [...course.sessionDates].reverse().find((date) => date <= today) ?? course.sessionDates[0] ?? ''
}

async function getAccessToken() {
  const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
  if (!session?.access_token) throw new Error('登入狀態已失效，請重新登入。')
  return session.access_token
}

export default function CoachAttendanceClient({ previewPayload, initialCourseId = '', initialSessionDate = '' }: { previewPayload?: AttendancePayload; initialCourseId?: string; initialSessionDate?: string } = {}) {
  const { language } = useLanguage()
  const [courses, setCourses] = useState<AttendanceCourse[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [checkins, setCheckins] = useState<StudentCheckin[]>([])
  const [makeups, setMakeups] = useState<CourseMakeupRequest[]>([])
  const [cancellations, setCancellations] = useState<SessionCancellation[]>([])
  const [includesEveryOperatingClass, setIncludesEveryOperatingClass] = useState(false)
  const [courseId, setCourseId] = useState('')
  const [sessionDate, setSessionDate] = useState('')
  const [cancellationReason, setCancellationReason] = useState('')
  const [draft, setDraft] = useState<Record<string, DraftRow>>({})
  const [activeFilter, setActiveFilter] = useState<AttendanceFilter>('unmarked')
  const [isLoading, setIsLoading] = useState(!previewPayload)
  const [isSaving, setIsSaving] = useState(false)
  const savingAttendance = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [leaveEnrollment, setLeaveEnrollment] = useState<Enrollment | null>(null)
  const [view, setView] = useState<'term' | 'day'>('day')
  const [editingId, setEditingId] = useState('')
  const [pendingLeaves, setPendingLeaves] = useState<Record<string, CoachLeaveChoice>>({})
  const remainingDraft = useRef<Record<string, DraftRow>>({})

  const loadAttendance = useCallback(async (preferredCourseId = '') => {
    setIsLoading(true)
    setError('')
    try {
      let payload: AttendancePayload
      if (previewPayload) {
        payload = previewPayload
      } else {
        const token = await getAccessToken()
        const response = await fetch('/api/coach/attendance', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        })
        payload = (await response.json().catch(() => ({}))) as AttendancePayload
        if (!response.ok) throw new Error(payload.error || '讀取點名資料失敗。')
      }

      const nextCourses = (payload.courses ?? []).filter((course) => !course.seasonStatus || course.seasonStatus === 'enrolling' || course.seasonStatus === 'active' || course.seasonStatus === 'completed')
      const picked = payload.focus?.courseId ? payload.focus : pickAttendanceFocus(nextCourses, taipeiDateKey())
      const requestedCourseId = preferredCourseId || initialCourseId
      const nextCourseId = nextCourses.some((course) => course.courseSeasonCourseId === requestedCourseId)
        ? requestedCourseId
        : nextCourses.some((course) => course.courseSeasonCourseId === picked.courseId)
          ? picked.courseId ?? ''
          : nextCourses[0]?.courseSeasonCourseId ?? ''
      const nextCourse = nextCourses.find((course) => course.courseSeasonCourseId === nextCourseId)
      setCourses(nextCourses)
      setIncludesEveryOperatingClass(Boolean(payload.includesEveryOperatingClass))
      setEnrollments(payload.enrollments ?? [])
      setAttendance(payload.attendance ?? [])
      setCheckins(payload.checkins ?? [])
      setMakeups(payload.makeups ?? [])
      setCancellations(payload.cancellations ?? [])
      setCourseId(nextCourseId)
      setSessionDate((current) => {
        if (current && nextCourse?.sessionDates.includes(current)) return current
        if (!preferredCourseId && initialSessionDate && nextCourse?.sessionDates.includes(initialSessionDate)) return initialSessionDate
        if (picked.sessionDate && nextCourse?.sessionDates.includes(picked.sessionDate)) return picked.sessionDate
        return defaultSessionDate(nextCourse)
      })
      return true
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '讀取點名資料失敗。')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [initialCourseId, initialSessionDate, previewPayload])

  useEffect(() => {
    if (!previewPayload) return
    void loadAttendance()
  }, [loadAttendance, previewPayload])

  useEffect(() => {
    if (previewPayload) return
    void loadAttendance()
  }, [loadAttendance, previewPayload])

  const selectedCourse = courses.find((course) => course.courseSeasonCourseId === courseId)
  const todayKey = taipeiDateKey()
  const todayCourses = courses.filter((course) => course.sessionDates.includes(todayKey)).sort((left, right) => (left.startTime || '99:99').localeCompare(right.startTime || '99:99'))
  const sessionMakeupEnrollmentIds = useMemo(() => new Set(makeups
    .filter((request) => request.target_course_season_course_id === courseId && request.target_session_date === sessionDate && ['scheduled', 'completed', 'forfeited'].includes(request.status))
    .map((request) => request.enrollment_id)), [courseId, makeups, sessionDate])
  const roster = useMemo(() => enrollments.filter((enrollment) => isEnrollmentInAttendanceSession(enrollment, courseId, sessionDate, sessionMakeupEnrollmentIds)), [courseId, sessionDate, enrollments, sessionMakeupEnrollmentIds])
  const savedByEnrollment = useMemo(() => new Map(attendance
    .filter((record) => record.course_season_course_id === courseId && record.session_date === sessionDate)
    .map((record) => [record.enrollment_id, record])), [attendance, courseId, sessionDate])
  const selectedCancellation = cancellations.find((record) => record.course_season_course_id === courseId && record.session_date === sessionDate)
  const isFutureSession = sessionDate > taipeiDateKey()
  const attendanceStartTime = coachAttendanceStartTime(selectedCourse?.startTime || '', selectedCourse?.classTime || '')
  const attendanceWindow = coachDutyWindow(sessionDate, attendanceStartTime)
  const attendanceLocked = !includesEveryOperatingClass && attendanceWindow.phase !== 'open'
  const attendanceWindowHint = attendanceWindow.phase === 'missing'
    ? '尚未設定點名開始時間'
    : attendanceWindow.phase === 'upcoming' && attendanceWindow.opensAt
      ? `將於 ${new Intl.DateTimeFormat(language, { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(attendanceWindow.opensAt)} 開放點名`
      : attendanceWindow.phase === 'closed'
        ? '本堂點名時間已結束'
        : `點名時間：課前 45 分鐘至當天 24:00（${APP_TIME_ZONE_LABEL}）`

  useEffect(() => {
    setCancellationReason(selectedCancellation?.reason ?? '')
  }, [courseId, sessionDate, selectedCancellation?.reason])

  useEffect(() => {
    const retained = remainingDraft.current
    remainingDraft.current = {}
    setDraft(Object.fromEntries(roster.map((enrollment) => {
      const record = savedByEnrollment.get(enrollment.id)
      return [enrollment.id, retained[enrollment.id] ?? { status: record?.status ?? 'unmarked', note: record?.note ?? '' }]
    })))
  }, [roster, savedByEnrollment])

  const counts = useMemo(() => roster.reduce((result, enrollment) => {
    const status = draft[enrollment.id]?.status ?? 'unmarked'
    result[status] += 1
    return result
  }, { present: 0, excused: 0, deducted: 0, unmarked: 0 } as Record<CourseAttendanceStatus | 'unmarked', number>), [draft, roster])
  const makeupCount = roster.filter(enrollment => sessionMakeupEnrollmentIds.has(enrollment.id)).length
  const visibleRoster = useMemo(() => roster.filter((enrollment) => editingId ? enrollment.id === editingId : activeFilter === 'makeup'
    ? sessionMakeupEnrollmentIds.has(enrollment.id)
    : (draft[enrollment.id]?.status ?? 'unmarked') === activeFilter), [activeFilter, draft, roster, sessionMakeupEnrollmentIds, editingId])
  const unsavedCount = useMemo(() => roster.filter((enrollment) => {
    const saved = savedByEnrollment.get(enrollment.id)
    const row = draft[enrollment.id] ?? { status: 'unmarked' as const, note: '' }
    return pendingLeaves[enrollment.id] || (saved?.status ?? 'unmarked') !== row.status || (saved?.note ?? '') !== row.note
  }).length, [draft, roster, savedByEnrollment, pendingLeaves])

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (unsavedCount || isSaving) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsavedCount, isSaving])

  useEffect(() => {
    setActiveFilter('unmarked')
  }, [courseId, sessionDate, leaveEnrollment?.id])

  function selectCourse(nextCourseId: string, nextDate = '') {
    if (unsavedCount && !window.confirm('有尚未儲存的變更，確定放棄並切換班級？')) return
    setEditingId('')
    setPendingLeaves({})
    const course = courses.find((item) => item.courseSeasonCourseId === nextCourseId)
    setCourseId(nextCourseId)
    setSessionDate(nextDate && course?.sessionDates.includes(nextDate) ? nextDate : defaultSessionDate(course))
    setView('day')
    setActiveFilter('unmarked')
    setMessage('')
  }

  function updateDraft(enrollmentId: string, value: Partial<DraftRow>) {
    setDraft((current) => {
      const existing = current[enrollmentId] ?? { status: 'unmarked' as const, note: '' }
      return { ...current, [enrollmentId]: { ...existing, ...value } }
    })
  }

  const loadLeaveOptions = useCallback(async (): Promise<CoachLeaveOption[]> => {
    const token = await getAccessToken()
    const response = await fetch(`/api/coach/attendance?leaveOptionsFor=${encodeURIComponent(courseId)}&sessionDate=${encodeURIComponent(sessionDate)}&enrollmentId=${encodeURIComponent(leaveEnrollment?.id ?? '')}`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
    const payload = await response.json()
    if (!response.ok) throw new Error(payload.error || '讀取補課課次失敗。')
    return payload.options ?? []
  }, [courseId, sessionDate, leaveEnrollment?.id])

  async function saveLeave(choice: CoachLeaveChoice) {
    if (!leaveEnrollment) return
    if (view === 'day') {
      setPendingLeaves(current => ({ ...current, [leaveEnrollment.id]: choice }))
      updateDraft(leaveEnrollment.id, { status: 'excused' })
      return
    }
    const token = await getAccessToken()
    const response = await fetch('/api/coach/attendance', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ intent: 'resolve_leave', courseSeasonCourseId: courseId, sessionDate, enrollmentId: leaveEnrollment.id, ...choice }),
    })
    const payload = await response.json()
    if (!response.ok) throw new Error(payload.error || '儲存請假失敗。')
    setMessage(payload.message)
    await loadAttendance(courseId)
    setActiveFilter('excused')
  }

  async function openLeave(enrollment: Enrollment) {
    if (isSaving || isLoading) return
    setError('')
    if (view !== 'day' && unsavedCount && !await saveAttendance()) return
    setLeaveEnrollment(enrollment)
  }

  async function saveAttendance(overrides?: Record<string, DraftRow>) {
    if (previewPayload) {
      setError('這是介面預覽，不會儲存點名。')
      return false
    }
    if (savingAttendance.current || isSaving || !courseId || !sessionDate || roster.length === 0) return false
    savingAttendance.current = true
    setIsSaving(true)
    setError('')
    setMessage('')
    try {
      const token = await getAccessToken()
      const changed = roster.filter(enrollment => {
        const row = (overrides ?? draft)[enrollment.id]
        const saved = savedByEnrollment.get(enrollment.id)
        return row && (pendingLeaves[enrollment.id] || row.status !== (saved?.status ?? 'unmarked') || row.note !== (saved?.note ?? ''))
      })
      const remaining = Object.fromEntries(changed.map(e => [e.id, (overrides ?? draft)[e.id]]))
      let wroteLeave = false
      try {
        for (const enrollment of changed) {
          const choice = pendingLeaves[enrollment.id]
          if (!choice) continue
          const result = await fetch('/api/coach/attendance', {
            method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ intent: 'resolve_leave', courseSeasonCourseId: courseId, sessionDate, enrollmentId: enrollment.id, ...choice }),
          })
          if (!result.ok) throw new Error(enrollment.name + '：' + ((await result.json()).error || '請假儲存失敗'))
          wroteLeave = true
          setPendingLeaves(current => { const next = { ...current }; delete next[enrollment.id]; return next })
          if (!remaining[enrollment.id].note || isFutureSession || attendanceLocked) delete remaining[enrollment.id]
        }
        const regular = changed.filter(e => remaining[e.id])
        if (regular.length) {
        const response = await fetch('/api/coach/attendance', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            courseSeasonCourseId: courseId,
            sessionDate,
            records: regular.map((enrollment) => ({
              enrollmentId: enrollment.id,
              status: (overrides ?? draft)[enrollment.id]?.status ?? 'unmarked',
              note: (overrides ?? draft)[enrollment.id]?.note ?? '',
            })),
          }),
        })
        const payload = (await response.json().catch(() => ({}))) as AttendancePayload
        if (!response.ok) throw new Error(payload.error || '儲存點名資料失敗。')
        }
      } catch (error) {
        if (wroteLeave) {
          remainingDraft.current = remaining
          await loadAttendance(courseId)
        }
        throw error
      }
      setMessage('點名結果已儲存。')
      return await loadAttendance(courseId)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '儲存點名資料失敗。')
      return false
    } finally {
      savingAttendance.current = false
      setIsSaving(false)
    }
  }

  async function closeEditor() {
    if (unsavedCount > 0 && !await saveAttendance()) return
    setEditingId('')
  }

  async function markStatus(enrollmentId: string, status: AttendanceDraftStatus) {
    if (savingAttendance.current || isSaving || isLoading) return
    if (view === 'day') {
      setPendingLeaves(current => { const next = { ...current }; delete next[enrollmentId]; return next })
      updateDraft(enrollmentId, { status, note: noteForCoachMark(draft[enrollmentId]?.note ?? '', status) })
      return
    }
    const next = { ...draft, [enrollmentId]: { status, note: noteForCoachMark(draft[enrollmentId]?.note ?? '', status) } }
    setDraft(next)
    await saveAttendance(next)
  }

  async function setSessionCancellation(cancelled: boolean) {
    if (!courseId || !sessionDate) return
    if (unsavedCount && !await saveAttendance()) return
    if (cancelled && !window.confirm(language === 'en' ? `Cancel the session on ${formatSessionDate(sessionDate, language)}?` : `確定將 ${formatSessionDate(sessionDate, language)} 標記為停課？`)) return
    if (!cancelled && !window.confirm(language === 'en' ? `Restore the session on ${formatSessionDate(sessionDate, language)}?` : `確定恢復 ${formatSessionDate(sessionDate, language)} 的課程？`)) return

    setIsSaving(true)
    setError('')
    setMessage('')
    try {
      const token = await getAccessToken()
      const response = await fetch('/api/coach/attendance', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'set_session_cancellation',
          courseSeasonCourseId: courseId,
          sessionDate,
          cancelled,
          cancellationReason: cancelled ? cancellationReason : '',
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as AttendancePayload
      if (!response.ok) throw new Error(payload.error || '更新停課狀態失敗。')
      setMessage(payload.message || '停課狀態已更新。')
      await loadAttendance(courseId)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '更新停課狀態失敗。')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-20 sm:pt-24">
      <section className="px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="container mx-auto max-w-7xl">
          <CoachSubNav />

          <header className="mb-6 border-b border-black/10 pb-6">
            <div>
              <p className="text-xs font-bold text-apple-blue sm:text-sm">課程管理</p>
              <h1 className="mt-1 text-3xl font-black text-black sm:text-4xl">課程點名</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-apple-gray-600">先點今天的班。草稿與已封存季度不會出現在這裡。{includesEveryOperatingClass ? '你的帳號可以點招生中與進行中的全部班級。' : '這裡只列出指派給你的班。'}</p>
              <button type="button" className="apple-button-outline mt-3 min-h-11 px-4 text-sm" disabled={isLoading || isSaving || unsavedCount > 0} onClick={() => void loadAttendance(courseId)}>更新簽到與補課名單</button>
              {unsavedCount > 0 ? <p className="mt-1 text-xs text-amber-800">請先儲存點名，再更新名單。</p> : null}
            </div>
          </header>

          {error ? <p className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p> : null}
          {message ? <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{message}</p> : null}

          {isLoading && !courses.length ? (
            <div className="py-20 text-center"><Loader2 className="mx-auto h-7 w-7 animate-spin" /><p className="mt-3 text-sm font-semibold text-apple-gray-500">正在讀取課程名單</p></div>
          ) : courses.length === 0 ? (
            <div className="rounded-lg border border-dashed border-black/15 bg-white p-10 text-center"><CalendarCheck2 className="mx-auto h-8 w-8 text-apple-gray-300" /><p className="mt-3 font-bold">目前沒有指派給你的招生中課程。</p><p className="mt-2 text-sm text-apple-gray-500">請由超級管理員在季度課程中指定教練。</p></div>
          ) : (
            <>
              <section className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className={`text-xs font-black ${isCarryoverSeasonStatus(selectedCourse?.seasonStatus) ? 'text-amber-800' : 'text-apple-blue'}`}>{attendanceSeasonCaption(selectedCourse ?? {}, todayKey)}</p>
                    <h2 className="mt-1 text-xl font-black">{selectedCourse?.seasonName || '課程點名'}</h2>
                  </div>
                  <p className="text-sm font-bold text-apple-gray-500">名單 {roster.length} 人</p>
                </div>
                <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                  {todayCourses.length ? todayCourses.map((course) => {
                    const active = course.courseSeasonCourseId === courseId && sessionDate === todayKey
                    return (
                      <button key={course.courseSeasonCourseId} type="button" aria-pressed={active} onClick={() => selectCourse(course.courseSeasonCourseId, todayKey)} className={`min-h-16 rounded-2xl border px-4 py-3 text-left ${active ? 'border-black bg-black text-white' : isCarryoverSeasonStatus(course.seasonStatus) ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-black/10 bg-apple-gray-50 text-black'}`}>
                        {isCarryoverSeasonStatus(course.seasonStatus) && !active ? <span className="mb-1 inline-flex rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-black tracking-wide text-amber-950">{course.seasonName || '2026 第四季'}</span> : null}
                        <span className="block text-lg font-black tabular-nums">{course.startTime || '時間未設定'}</span>
                        <span className="mt-1 block text-sm font-bold leading-5">{course.courseName}</span>
                      </button>
                    )
                  }) : <p className="rounded-2xl border border-dashed border-black/15 p-4 text-sm font-semibold leading-6 text-apple-gray-600 md:col-span-2">今天沒有可點名的課次。請在下方改選其他課次。</p>}
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <label><span className="mb-2 block text-xs font-bold text-apple-gray-500">班級</span><select disabled={isSaving || isLoading} value={courseId} onChange={(event) => selectCourse(event.target.value)} className="apple-input">{courses.map((course) => <option key={course.courseSeasonCourseId} value={course.courseSeasonCourseId}>{course.seasonName}{attendanceCourseOptionSuffix(course, todayKey)}｜{course.weekday}｜{course.location}｜{course.courseName}</option>)}</select></label>
                  <label><span className="mb-2 block text-xs font-bold text-apple-gray-500">點名課次</span><select disabled={isSaving || isLoading} value={sessionDate} onChange={async (event) => { const date = event.target.value; if (unsavedCount) { setError('請先儲存本堂紀錄再切換課次。'); return }; setSessionDate(date); setView('day'); setActiveFilter('unmarked'); setMessage('') }} className="apple-input">{selectedCourse?.sessionDates.map((date) => <option key={date} value={date}>第 {selectedCourse.sessionDates.indexOf(date) + 1} 堂｜{formatSessionDate(date, language)}{date > todayKey ? '｜未開始' : date === todayKey ? '｜今天' : ''}</option>)}</select></label>
                </div>
                <p className="mt-3 text-xs font-semibold text-apple-gray-500">{selectedCourse?.meetingPoint || selectedCourse?.location}</p>
                <p className="mt-2 text-xs font-semibold text-apple-gray-600">{attendanceWindowHint}。請假仍可提前登記。</p>
              </section>

              <div className="mt-4 grid grid-cols-2 gap-2 md:hidden" role="group" aria-label="出勤檢視">{(['day', 'term'] as const).map(mode => <button key={mode} type="button" disabled={isLoading || isSaving} aria-pressed={view === mode} className={view === mode ? 'apple-button-primary min-h-12 px-5' : 'apple-button-outline min-h-12 px-5'} onClick={async () => { if (unsavedCount) { setError('請先儲存本堂紀錄再切換檢視。'); return }; setEditingId(''); setView(mode) }}>{mode === 'term' ? '整期總表' : '當堂點名'}</button>)}</div>
              <div className="md:mt-4 md:grid md:grid-cols-[minmax(0,1.05fr)_minmax(340px,0.95fr)] md:items-start md:gap-4">
              <div className={view === 'term' ? 'block min-w-0' : 'hidden min-w-0 md:block'}>
                <AttendanceTermView courseId={courseId} dates={selectedCourse?.sessionDates ?? []} today={todayKey} students={enrollments} records={attendance} makeups={makeups} cancellations={cancellations} disabled={isLoading || isSaving} onEdit={(id, date) => { setSessionDate(date); setEditingId(id); setView('day'); setError(''); setMessage('') }} />
              </div>

              {view === 'day' || editingId ? <AttendanceEditorPanel open={Boolean(editingId)} busy={isSaving || isLoading} onClose={() => void closeEditor()}>
              {editingId && <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b bg-white py-3"><h2 className="font-bold">{enrollments.find(e => e.id === editingId)?.name} · {formatSessionDate(sessionDate, language)}</h2><button type="button" disabled={isSaving || isLoading} onClick={() => void closeEditor()} className="apple-button-outline min-h-11 !w-auto shrink-0 px-4">完成</button></div>}
              {!editingId && <section className={`mt-4 flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-end ${selectedCancellation ? 'border-red-200 bg-red-50' : 'border-black/10 bg-white'}`}>
                <div>
                  <p className="flex items-center gap-2 font-black text-apple-gray-950"><Ban className={`h-4 w-4 ${selectedCancellation ? 'text-red-600' : 'text-apple-gray-400'}`} />{selectedCancellation ? '本堂已停課' : '本堂正常開課'}</p>
                  <p className="mt-1 text-xs font-semibold leading-5 text-apple-gray-500">{selectedCancellation?.reason || '停課是整堂課的狀態，不需要逐位學員點選。'}</p>
                  {!selectedCancellation ? <input value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} maxLength={300} className="apple-input mt-3 min-h-10 w-full text-sm sm:w-80" placeholder="停課原因（選填）" /> : null}
                </div>
                <button type="button" disabled={isSaving} onClick={() => setSessionCancellation(!selectedCancellation)} className="apple-button-outline min-h-10 shrink-0 gap-2 px-4 text-sm disabled:opacity-40">
                  {selectedCancellation ? <RotateCcw className="h-4 w-4" /> : <Ban className="h-4 w-4" />}{selectedCancellation ? '恢復開課' : '標記停課'}
                </button>
              </section>}

              <div className={`my-4 grid-cols-2 gap-2 sm:grid-cols-5 ${editingId ? 'hidden' : 'grid'}`}>
                {([
                  ['present', '到課', counts.present, 'text-emerald-700'],
                  ['excused', '請假', counts.excused, 'text-amber-700'],
                  ['makeup', '補課學生', makeupCount, 'text-blue-700'],
                  ['unmarked', '未點', counts.unmarked, 'text-apple-gray-500'],
                  ['deducted', '已扣除', counts.deducted, 'text-black'],
                ] as Array<[AttendanceFilter, string, number, string]>).map(([filter, label, value, tone]) => <button type="button" key={filter} aria-pressed={activeFilter === filter} onClick={() => setActiveFilter(filter)} className={`rounded-lg border bg-white p-3 text-center transition hover:border-black/35 ${activeFilter === filter ? 'border-black ring-1 ring-black/10' : 'border-black/10'}`}><p className={`text-xl font-black ${tone}`}>{value}</p><p className="mt-1 text-[11px] font-bold text-apple-gray-500 sm:text-xs">{label}</p></button>)}
              </div>

              <section className="overflow-hidden rounded-lg border border-black/10 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-black/10 px-4 py-3"><h2 className="flex items-center gap-2 font-black"><UsersRound className="h-4 w-4" />學員名單</h2><span className="text-xs font-bold text-apple-gray-500">{formatSessionDate(sessionDate, language)} · {visibleRoster.length} 人 · 學員到課率 {(() => { const rate = studentOfficialRate(roster.map((enrollment) => ({ status: (draft[enrollment.id]?.status ?? savedByEnrollment.get(enrollment.id)?.status ?? 'unmarked') })), roster.length); return rate ? `${rate.present}/${rate.rosterCount}` : '—' })()}（只計教練代打）</span></div>
                <div className="divide-y divide-black/5">
                  {visibleRoster.map((enrollment) => {
                    const row = draft[enrollment.id] ?? { status: 'unmarked' as const, note: '' }
                    const earlyAttendance = Boolean(enrollment.billing_start_session_date && sessionDate < enrollment.billing_start_session_date && row.status === 'present')
                    const verifiesClaim = enrollment.prior_attendance_claimed && enrollment.billing_start_session_date === sessionDate
                    const makeup = makeups.find((item) => item.enrollment_id === enrollment.id && item.target_course_season_course_id === courseId && item.target_session_date === sessionDate)
                    const selfCheckin = checkins.find((item) => item.enrollment_id === enrollment.id && item.course_season_course_id === courseId && item.session_date === sessionDate)
                    const originalLeave = makeups.find((item) => item.enrollment_id === enrollment.id && item.original_course_season_course_id === courseId && item.original_session_date === sessionDate)
                    return (
                      <article key={enrollment.id} className="p-3 md:p-4">
                        <div className="flex items-center gap-2 md:hidden">
                          <p className="min-w-0 flex-1 truncate text-sm font-black text-black">{enrollment.name || enrollment.email}</p>
                          <span className="shrink-0 text-xs font-black text-apple-gray-700">{row.status === 'present' ? '到課 · 代打' : row.status === 'excused' ? '請假' : row.status === 'deducted' ? '已扣除' : '未點'}</span>
                          <div className="flex shrink-0 gap-1">
                            {statusOptions.map((option) => {
                              const Icon = option.icon
                              const active = row.status === option.value
                              const disabled = isSaving || isLoading || Boolean(selectedCancellation) || (option.value === 'excused'
                                ? Boolean(makeup && (makeup.status === 'completed' || selfCheckin || row.status === 'present')) || (originalLeave?.status !== 'self_training' && isFinalizedLeave(originalLeave?.status))
                                : isFutureSession || attendanceLocked || Boolean(originalLeave))
                              return <button key={option.value} type="button" disabled={disabled} aria-pressed={active} aria-label={option.value === 'present' ? '代打到課' : option.label} onClick={() => option.value === 'excused' ? openLeave(enrollment) : markStatus(enrollment.id, active ? 'unmarked' : option.value)} className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border disabled:opacity-40 ${active ? option.tone : 'border-black/10 bg-white text-apple-gray-500'}`}><Icon className="h-4 w-4" /></button>
                            })}
                          </div>
                        </div>
                        <div className="hidden flex-col gap-3 md:flex lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <p className="truncate font-black text-black">{enrollment.name || enrollment.email}</p>
                            {enrollment.status !== 'approved' && <p className="mt-1 text-xs text-amber-700">{enrollment.status === 'rejected' ? '待補件' : enrollment.status === 'pending_transfer' ? '待匯款' : '待核帳'} · 可正常點名</p>}
                            <p className="mt-1 truncate text-[11px] font-bold text-apple-gray-500">所屬班級：{enrollment.home_course_name}</p>
                            {makeup ? <p className="mt-2 rounded-md bg-blue-50 p-2 text-xs font-bold text-blue-800">補課學員｜來自 {enrollment.home_course_name}｜原請假日期：{formatSessionDate(makeup.original_session_date, language)}</p> : null}
                            {originalLeave ? <p className="mt-2 text-xs font-bold text-amber-800">原班請假保留｜{originalLeave.status === 'self_training' ? '自主訓練 · 可點選請假調整補課方式' : originalLeave.status === 'completed' ? '補課已完成' : originalLeave.status === 'forfeited' ? '補課資格已結束' : originalLeave.target_session_date ? `已安排 ${formatSessionDate(originalLeave.target_session_date, language)} 補課` : '尚未安排補課'}</p> : null}
                            {STUDENT_GPS_CHECKIN_ENABLED ? <p className="mt-2 text-xs font-bold text-apple-blue">{attendanceVerification(Boolean(selfCheckin), savedByEnrollment.get(enrollment.id)?.status)}</p> : null}
                            <p className="mt-1 truncate text-xs text-apple-gray-500">{enrollment.email}</p>
                            <p className="mt-1 text-xs font-semibold text-apple-gray-500">計費起點：{enrollment.billing_start_session_date ? formatSessionDate(enrollment.billing_start_session_date, language) : '未設定'}</p>
                            {enrollment.emergency_contact_name || enrollment.emergency_contact_phone ? <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs font-bold text-red-700"><span>緊急聯絡：{enrollment.emergency_contact_name || '未填姓名'}</span>{enrollment.emergency_contact_phone ? <a href={`tel:${enrollment.emergency_contact_phone}`} className="inline-flex items-center gap-1 underline underline-offset-2"><Phone className="h-3.5 w-3.5" />{enrollment.emergency_contact_phone}</a> : null}</p> : null}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 lg:w-[300px]">
                            {statusOptions.map((option) => {
                              const Icon = option.icon
                              const active = row.status === option.value
                              const disabled = isSaving || isLoading || Boolean(selectedCancellation) || (option.value === 'excused'
                                ? sessionDate < new Date(Date.now() + 8 * 3600000 - 7 * 86400000).toISOString().slice(0, 10) || Boolean(makeup && (makeup.status === 'completed' || selfCheckin || row.status === 'present')) || (originalLeave?.status !== 'self_training' && isFinalizedLeave(originalLeave?.status))
                                : isFutureSession || attendanceLocked || Boolean(originalLeave))
                              return <button key={option.value} type="button" disabled={disabled} aria-pressed={active} onClick={() => option.value === 'excused' ? openLeave(enrollment) : markStatus(enrollment.id, active ? 'unmarked' : option.value)} className={`inline-flex min-h-12 items-center justify-center gap-1 rounded-xl border px-2 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-40 ${active ? option.tone : 'border-black/10 bg-white text-apple-gray-500 hover:bg-apple-gray-50'}`}><Icon className="h-4 w-4" /><span>{option.label}</span></button>
                            })}
                          </div>
                        </div>
                        {pendingLeaves[enrollment.id] && <div className="mt-2 flex items-center gap-3 text-sm"><span>{pendingLeaves[enrollment.id].leaveMode === 'self_training' ? '自主訓練' : '線下補課 ' + pendingLeaves[enrollment.id].targetSessionDate} · 待儲存</span><button type="button" disabled={isSaving} className="underline" onClick={() => markStatus(enrollment.id, savedByEnrollment.get(enrollment.id)?.status ?? 'unmarked')}>撤回這次請假選擇</button></div>}
                        {earlyAttendance ? <p className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs font-bold leading-5 text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />本次到課早於學員選擇的計費起點，儲存後會交由管理員處理補繳或免除。</p> : null}
                        {verifiesClaim ? <p className="mt-3 rounded-md bg-blue-50 p-2.5 text-xs font-bold leading-5 text-blue-800">這堂是學員申報的補繳課次；點名結果會自動完成到課核對。</p> : null}
                        <input disabled={isSaving || isLoading || Boolean(selectedCancellation) || isFutureSession || attendanceLocked} value={row.note} onChange={(event) => updateDraft(enrollment.id, { note: event.target.value })} className="apple-input mt-3 hidden min-h-10 text-sm disabled:cursor-not-allowed disabled:opacity-50 md:block" maxLength={300} placeholder={isFutureSession || attendanceLocked ? '目前不在點名時間內' : '點名備註（選填）'} />
                        <p className="mt-2 hidden text-xs text-apple-gray-500 md:block">{view === 'day' ? '點名與請假選好後，請按' : '點名狀態即時儲存；備註請按'}{editingId ? '「完成」或' : ''}「儲存本堂紀錄」。到課由教練逐個代打，會計入學員到課率。{savedByEnrollment.get(enrollment.id)?.updated_at ? ` 上次更新：${new Date(savedByEnrollment.get(enrollment.id)!.updated_at).toLocaleString(language, { timeZone: 'Asia/Taipei' })}` : ''}</p>
                      </article>
                    )
                  })}
                  {!visibleRoster.length ? <p className="p-10 text-center text-sm font-semibold text-apple-gray-500">{activeFilter === 'unmarked' ? '本堂所有學員皆已完成點名。' : '目前沒有符合此篩選的學員。'}</p> : null}
                </div>
              </section>

              <div className="sticky bottom-24 z-20 mt-5 flex flex-col items-stretch justify-end gap-2 bg-apple-gray-50/95 py-2 sm:flex-row sm:items-center md:static"><p role="status" className="text-center text-xs font-bold text-apple-gray-500 sm:text-left">{isSaving ? '正在儲存，請稍候' : attendanceLocked ? `${attendanceWindowHint}；可提前登記請假` : unsavedCount > 0 ? `尚有 ${unsavedCount} 筆未儲存變更` : view === 'day' ? '選好後統一儲存' : '點名狀態會自動儲存'}</p><button type="button" disabled={isSaving || !roster.length || !sessionDate || Boolean(selectedCancellation) || unsavedCount === 0 || (attendanceLocked && Object.keys(pendingLeaves).length === 0)} onClick={() => void saveAttendance()} className="apple-button-primary min-h-12 w-full gap-2 px-6 shadow-sm disabled:opacity-40 sm:w-auto">{isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}儲存本堂紀錄</button></div>
              {error && editingId ? <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
              </AttendanceEditorPanel> : null}
              </div>
            </>
          )}
        </div>
      </section>
      {leaveEnrollment && <CoachLeaveDialog studentName={leaveEnrollment.name} sessionDate={sessionDate} loadOptions={loadLeaveOptions} onSave={saveLeave} onClose={() => setLeaveEnrollment(null)} />}
    </div>
  )
}
