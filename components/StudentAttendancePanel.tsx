'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/app/language-context'
import { Ban, CalendarCheck2, Check, ChevronDown, Clock3, Loader2, RotateCcw, X } from 'lucide-react'
import {
  courseSessionStart,
  featuredAttendanceKey,
  formatAttendanceDate,
  isBeforeCourseStart,
  isCourseSessionAfter,
  nearestUpcomingCourseSession,
  type CourseAttendanceRecord,
  type CourseMakeupRequest,
  type CourseSessionCancellation,
  type StudentAttendanceCourse,
  type StudentAttendanceEnrollment,
} from '@/lib/course-attendance'
import AcceptanceTestCheckin from '@/components/AcceptanceTestCheckin'
import { supabase } from '@/lib/supabase'
import { displayCourseTime } from '@/lib/course-sort'
import { attendanceVerification, studentCheckinOpen, type StudentCheckin } from '@/lib/student-checkin'
import { validStudentGps } from '@/lib/attendance-mark'

type AttendancePayload = {
  season?: { id: string; name: string; code: string; endsOn: string }
  seasons?: Array<{ id: string; name: string }>
  courses?: StudentAttendanceCourse[]
  enrollments?: StudentAttendanceEnrollment[]
  attendance?: CourseAttendanceRecord[]
  makeups?: CourseMakeupRequest[]
  cancellations?: CourseSessionCancellation[]
  checkins?: StudentCheckin[]
  message?: string
  error?: string
}

type AttendanceRow = {
  key: string
  enrollment: StudentAttendanceEnrollment
  course: StudentAttendanceCourse
  sessionDate: string
  record?: CourseAttendanceRecord
  makeup?: CourseMakeupRequest
  cancellation?: CourseSessionCancellation
}

const statusLabels = {
  present: '到課',
  excused: '請假',
  deducted: '已扣除',
} as const

async function getAccessToken() {
  const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
  if (!session?.access_token) throw new Error('登入狀態已失效，請重新登入。')
  return session.access_token
}

export default function StudentAttendancePanel({ previewPayload }: { previewPayload?: AttendancePayload } = {}) {
  const { language } = useLanguage()
  const [payload, setPayload] = useState<AttendancePayload>(previewPayload ?? {})
  const [isLoading, setIsLoading] = useState(!previewPayload)
  const [busyKey, setBusyKey] = useState('')
  const [editingRequestId, setEditingRequestId] = useState('')
  const [targetValue, setTargetValue] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [seasonId, setSeasonId] = useState('')
  const [othersOpen, setOthersOpen] = useState(false)
  const [unlockedKeys, setUnlockedKeys] = useState<Record<string, boolean>>({})
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const loadAttendance = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const token = await getAccessToken()
      const response = await fetch(`/api/student/attendance${seasonId ? `?seasonId=${encodeURIComponent(seasonId)}` : ''}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const nextPayload = (await response.json().catch(() => ({}))) as AttendancePayload
      if (!response.ok) throw new Error(nextPayload.error || '讀取點名表失敗。')
      setPayload(nextPayload)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '讀取點名表失敗。')
    } finally {
      setIsLoading(false)
    }
  }, [seasonId])

  useEffect(() => {
    if (previewPayload) return
    void loadAttendance()
  }, [loadAttendance, previewPayload])

  const courses = useMemo(() => payload.courses ?? [], [payload.courses])
  const enrollments = useMemo(() => payload.enrollments ?? [], [payload.enrollments])
  const cancellations = useMemo(() => payload.cancellations ?? [], [payload.cancellations])
  const rows = useMemo<AttendanceRow[]>(() => enrollments.flatMap((enrollment) => {
    const course = courses.find((item) => item.courseSeasonCourseId === enrollment.courseSeasonCourseId)
    if (!course) return []
    return course.sessionDates.map((sessionDate) => ({
      key: `${enrollment.id}:${sessionDate}`,
      enrollment,
      course,
      sessionDate,
      record: payload.attendance?.find((record) => record.enrollment_id === enrollment.id
        && record.course_season_course_id === course.courseSeasonCourseId
        && record.session_date === sessionDate),
      makeup: payload.makeups?.find((request) => request.enrollment_id === enrollment.id
        && request.original_course_season_course_id === course.courseSeasonCourseId
        && request.original_session_date === sessionDate
        && request.status !== 'cancelled'),
      cancellation: cancellations.find((item) => item.course_season_course_id === course.courseSeasonCourseId && item.session_date === sessionDate),
    }))
  }).sort((first, second) => first.sessionDate.localeCompare(second.sessionDate)), [cancellations, courses, enrollments, payload.attendance, payload.makeups])

  const courseNames = useMemo(() => new Map(courses.map((course) => [course.courseSeasonCourseId, course.courseName])), [courses])
  const featuredKey = useMemo(() => featuredAttendanceKey(rows.map((row) => ({
    key: row.key,
    sessionDate: row.sessionDate,
    classTime: row.course.classTime,
    startTime: row.course.startTime ?? '',
  })), now), [now, rows])
  const sessionOrder = useMemo(() => new Map(rows.map((row, index) => [row.key, index])), [rows])
  const visibleRows = othersOpen ? rows : rows.filter((row) => row.key === featuredKey)
  const hasHiddenSessions = rows.length > (featuredKey ? 1 : 0)

  const nearestSessionKeys = useMemo(() => new Map(enrollments.flatMap((enrollment) => {
    const course = courses.find((item) => item.courseSeasonCourseId === enrollment.courseSeasonCourseId)
    if (!course) return []
    const cancelledDates = new Set(cancellations
      .filter((item) => item.course_season_course_id === course.courseSeasonCourseId)
      .map((item) => item.session_date))
    const nearestSessionDate = nearestUpcomingCourseSession(
      course.sessionDates,
      course.classTime,
      cancelledDates,
    )
    return nearestSessionDate ? [[enrollment.id, `${enrollment.id}:${nearestSessionDate}`] as const] : []
  })), [cancellations, courses, enrollments])

  function targetOptions(row: AttendanceRow) {
    return courses.flatMap((course) => {
      if (course.courseSeasonCourseId === row.course.courseSeasonCourseId) return []
      return course.sessionDates.flatMap((sessionDate) => {
        const cancelled = cancellations.some((item) => item.course_season_course_id === course.courseSeasonCourseId && item.session_date === sessionDate)
        const scheduledCount = course.scheduledMakeupCounts[sessionDate] ?? 0
        const isCurrentTarget = row.makeup?.target_course_season_course_id === course.courseSeasonCourseId && row.makeup.target_session_date === sessionDate
        const full = (course.registeredCount ?? course.approvedCount) + scheduledCount >= course.capacity
        const afterOriginalSession = isCourseSessionAfter(
          sessionDate,
          course.classTime,
          row.sessionDate,
          row.course.classTime,
        )
        const withinSeason = !payload.season?.endsOn || sessionDate <= payload.season.endsOn
        if (
          cancelled
          || !afterOriginalSession
          || !withinSeason
          || !isBeforeCourseStart(sessionDate, course.classTime)
          || (full && !isCurrentTarget)
        ) return []
        return [{
          value: `${course.courseSeasonCourseId}|${sessionDate}`,
          label: `${course.courseName}｜${formatAttendanceDate(sessionDate, language)}｜${displayCourseTime(course.classTime)}`,
          startsAt: courseSessionStart(sessionDate, course.classTime).getTime(),
        }]
      })
    }).sort((first, second) => first.startsAt - second.startsAt || first.label.localeCompare(second.label, 'zh-TW'))
  }

  async function gpsCheckIn(key: string, enrollmentId: string, courseSeasonCourseId: string, sessionDate: string) {
    setBusyKey(key)
    setError('')
    setMessage('')
    if (!navigator.geolocation) {
      setError('GPS 沒有成功，不能改成手動簽到。請口頭詢問其他學員。')
      setBusyKey('')
      return
    }
    let position: GeolocationPosition
    try {
      position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error('gps')), { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 })
      })
    } catch {
      setError('GPS 沒有成功，不能改成手動簽到。請口頭詢問其他學員。')
      setBusyKey('')
      return
    }
    if (!validStudentGps(position.coords.latitude, position.coords.longitude)) {
      setError('GPS 沒有成功，不能改成手動簽到。請口頭詢問其他學員。')
      setBusyKey('')
      return
    }
    if (previewPayload) {
      window.sessionStorage.setItem(`class-plan-unlock:${courseSeasonCourseId}:${sessionDate}`, '1')
      setUnlockedKeys((current) => ({ ...current, [`${enrollmentId}:${courseSeasonCourseId}:${sessionDate}`]: true }))
      setMessage('GPS 打卡成功，當天課表已解鎖。')
      setBusyKey('')
      return
    }
    await runAction(key, {
      intent: 'check_in',
      enrollmentId,
      courseSeasonCourseId,
      sessionDate,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    })
  }

  async function runAction(key: string, body: Record<string, string | number>) {
    setBusyKey(key)
    setError('')
    setMessage('')
    try {
      const token = await getAccessToken()
      const response = await fetch(`/api/student/attendance?seasonId=${encodeURIComponent(payload.season?.id ?? '')}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = (await response.json().catch(() => ({}))) as AttendancePayload
      if (!response.ok) throw new Error(result.error || '點名操作失敗。')
      setMessage(result.message || '點名資料已更新。')
      setEditingRequestId('')
      setTargetValue('')
      await loadAttendance()
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : '點名操作失敗。')
    } finally {
      setBusyKey('')
    }
  }

  function openMakeupPicker(row: AttendanceRow) {
    if (!row.makeup) return
    setEditingRequestId(row.makeup.id)
    setTargetValue(row.makeup.target_course_season_course_id && row.makeup.target_session_date
      ? `${row.makeup.target_course_season_course_id}|${row.makeup.target_session_date}`
      : '')
  }

  function checkinControl(enrollmentId: string, course: StudentAttendanceCourse, sessionDate: string) {
    const checked = Boolean(unlockedKeys[`${enrollmentId}:${course.courseSeasonCourseId}:${sessionDate}`]) || payload.checkins?.find((item) => item.enrollment_id === enrollmentId && item.course_season_course_id === course.courseSeasonCourseId && item.session_date === sessionDate)
    const marked = payload.attendance?.find((item) => item.enrollment_id === enrollmentId && item.course_season_course_id === course.courseSeasonCourseId && item.session_date === sessionDate)
    const cancelled = cancellations.some((item) => item.course_season_course_id === course.courseSeasonCourseId && item.session_date === sessionDate)
    const open = !cancelled && studentCheckinOpen(sessionDate, course.startTime ?? '', now)
    const key = `checkin:${enrollmentId}:${course.courseSeasonCourseId}:${sessionDate}`
    return <div className="mt-3 rounded-lg border border-black/10 bg-white p-3">
      <p className="text-xs font-bold text-apple-gray-700">{cancelled ? '本堂停課' : attendanceVerification(Boolean(checked), marked?.status)}</p>
      <p className="mt-1 text-xs text-apple-gray-500">GPS 打卡成功會立刻解鎖當天課表。打卡失敗不能改用手填，請口頭詢問其他學員。</p>
      {!checked && open ? <button type="button" disabled={Boolean(busyKey)} className="apple-button-primary mt-3 min-h-11 w-full sm:w-auto" onClick={() => void gpsCheckIn(key, enrollmentId, course.courseSeasonCourseId, sessionDate)}>{busyKey === key ? '正在取得 GPS…' : 'GPS 打卡'}</button> : null}
    </div>
  }

  if (isLoading && !payload.season) {
    return <section id="attendance" className="apple-card mb-6 scroll-mt-28 p-6"><div className="flex min-h-32 items-center justify-center gap-2 text-sm font-bold text-apple-gray-500"><Loader2 className="h-5 w-5 animate-spin" />正在讀取本季度點名表</div></section>
  }

  return (
    <section id="attendance" className="apple-card mb-6 scroll-mt-28 overflow-hidden">
      <div className="border-b border-black/10 p-5 md:p-6">
        <div>
          <p className="text-sm font-semibold text-apple-blue">{payload.season?.name || '本季度'}</p>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-black text-apple-gray-900"><CalendarCheck2 className="h-6 w-6" />我的點名表</h2>
          {(payload.seasons?.length ?? 0) > 1 ? <label className="mt-3 block text-sm font-bold">查看季度<select aria-label="學員點名季度" className="apple-input mt-1 min-h-11" value={payload.season?.id ?? ''} disabled={isLoading || Boolean(busyKey)} onChange={(event) => { setSeasonId(event.target.value); setEditingRequestId(''); setTargetValue(''); setOthersOpen(false) }}>{payload.seasons?.map((season) => <option key={season.id} value={season.id}>{season.name}</option>)}</select></label> : null}
          <p className="mt-2 text-sm leading-6 text-apple-gray-600">查看自己的到課紀錄；只能為最近一堂課請假，補課則可選擇原課次之後、本季度內其他班級的可用課次。</p>
        </div>
      </div>

      {previewPayload ? null : <AcceptanceTestCheckin role="student" className="m-4 sm:m-5" />}

      {error ? <p className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p> : null}
      {message ? <p className="m-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{message}</p> : null}

      {enrollments.length === 0 ? (
        <div className="p-8 text-center"><CalendarCheck2 className="mx-auto h-8 w-8 text-apple-gray-300" /><p className="mt-3 font-bold text-apple-gray-900">目前沒有以此登入信箱核准的本季度課程。</p><p className="mt-2 text-sm leading-6 text-apple-gray-500">這裡不會改列出其他班級。如報名使用其他信箱，請聯絡管理員協助確認。</p></div>
      ) : (
        <div>
          {othersOpen && hasHiddenSessions ? (
            <button type="button" aria-expanded="true" aria-controls="student-attendance-session-list" onClick={() => setOthersOpen(false)} className="flex w-full items-center justify-between gap-3 border-b border-black/5 px-4 py-4 text-left text-sm font-black text-apple-gray-800 transition hover:bg-apple-gray-50 sm:px-5">
              <span>收合其他課次</span>
              <ChevronDown className="h-4 w-4 shrink-0 rotate-180 text-apple-gray-500 transition-transform" />
            </button>
          ) : null}
          {!othersOpen && !featuredKey && rows.length > 0 ? (
            <div className="p-8 text-center"><CalendarCheck2 className="mx-auto h-8 w-8 text-apple-gray-300" /><p className="mt-3 font-bold text-apple-gray-900">本季度沒有尚未結束的課次。</p></div>
          ) : null}
          <div id="student-attendance-session-list" className="divide-y divide-black/5">
          {visibleRows.map((row) => {
            const index = sessionOrder.get(row.key) ?? 0
            const canChangeBeforeClass = isBeforeCourseStart(row.sessionDate, row.course.classTime)
            const canRequestLeave = nearestSessionKeys.get(row.enrollment.id) === row.key
              && canChangeBeforeClass
              && !row.cancellation
              && !row.record
              && !row.makeup
            const options = targetOptions(row)
            const targetCourseName = row.makeup?.target_course_season_course_id ? courseNames.get(row.makeup.target_course_season_course_id) : ''
            const isEditing = row.makeup?.id === editingRequestId
            const status = row.cancellation ? '停課' : row.record ? statusLabels[row.record.status] : '未點'
            const statusTone = row.cancellation
              ? 'bg-red-50 text-red-700'
              : row.record?.status === 'present'
                ? 'bg-emerald-50 text-emerald-700'
                : row.record?.status === 'excused'
                  ? 'bg-amber-50 text-amber-800'
                  : row.record?.status === 'deducted'
                    ? 'bg-black text-white'
                    : 'bg-apple-gray-100 text-apple-gray-600'
            return (
              <article key={row.key} className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-apple-gray-100 text-xs font-black text-apple-gray-600">{index + 1}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <p className="font-black text-apple-gray-950">{formatAttendanceDate(row.sessionDate, language)} · {displayCourseTime(row.course.classTime)}</p>
                        <p className="mt-1 text-xs font-semibold text-apple-gray-500">所屬班級：{row.course.courseName}</p>
                      </div>
                      <span className={`w-fit rounded-full px-3 py-1 text-xs font-black ${statusTone}`}>{status}</span>
                    </div>

                    {row.cancellation ? <p className="mt-3 flex items-center gap-2 text-xs font-bold text-red-700"><Ban className="h-3.5 w-3.5" />{row.cancellation.reason || '本堂停課，不需要請假或扣除課次。'}</p> : null}
                    {!row.makeup ? checkinControl(row.enrollment.id, row.course, row.sessionDate) : null}
                    {row.makeup && ['scheduled', 'completed'].includes(row.makeup.status) && row.makeup.target_session_date ? (() => {
                      const target = courses.find((course) => course.courseSeasonCourseId === row.makeup?.target_course_season_course_id)
                      return target ? <div className="mt-3 rounded-lg bg-blue-50 p-3"><p className="text-sm font-bold">補課簽到 · {target.courseName} · {formatAttendanceDate(row.makeup!.target_session_date!, language)}</p>{checkinControl(row.enrollment.id, target, row.makeup!.target_session_date!)}</div> : null
                    })() : null}

                    {row.makeup?.status === 'scheduled' && targetCourseName && row.makeup.target_session_date ? (
                      <p className="mt-3 rounded-lg bg-blue-50 p-3 text-xs font-bold leading-5 text-blue-800">補課安排：{targetCourseName}｜{formatAttendanceDate(row.makeup.target_session_date, language)}</p>
                    ) : row.makeup?.status === 'completed' && targetCourseName && row.makeup.target_session_date ? (
                      <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs font-bold leading-5 text-emerald-800">補課已完成：{targetCourseName}｜{formatAttendanceDate(row.makeup.target_session_date, language)}</p>
                    ) : row.makeup?.status === 'self_training' ? (
                      <p className="mt-3 rounded-lg bg-blue-50 p-3 text-xs font-bold leading-5 text-blue-800">自主訓練｜教練已提供課表，本次請假不可再安排線下補課。</p>
                    ) : row.makeup?.status === 'forfeited' ? (
                      <p className="mt-3 rounded-lg bg-apple-gray-100 p-3 text-xs font-bold leading-5 text-apple-gray-600">本次補課資格已結束。</p>
                    ) : row.makeup?.status === 'needs_reselection' ? (
                      <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-800">原補課課次已停課，請重新選擇本季度其他課次。</p>
                    ) : row.makeup?.status === 'leave_requested' ? (
                      <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-800">請假已成立，尚未選擇補課課次。</p>
                    ) : null}

                    {isEditing && row.makeup ? (
                      <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
                        <label className="block"><span className="mb-2 block text-xs font-black text-blue-900">選擇原課次之後、本季度其他班級的補課課次</span><select value={targetValue} onChange={(event) => setTargetValue(event.target.value)} className="apple-input min-h-11 bg-white text-sm"><option value="">請選擇課次</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                        {options.length === 0 ? <p className="mt-2 text-xs font-semibold leading-5 text-blue-800">目前沒有原課次之後、尚未開始且未額滿的本季度補課課次，稍後可再回來查看。</p> : null}
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <button type="button" disabled={!targetValue || Boolean(busyKey)} onClick={() => {
                            const [targetCourseSeasonCourseId, targetSessionDate] = targetValue.split('|')
                            void runAction(`schedule:${row.key}`, { intent: 'schedule_makeup', enrollmentId: row.enrollment.id, requestId: row.makeup!.id, targetCourseSeasonCourseId, targetSessionDate })
                          }} className="apple-button-primary min-h-10 gap-2 px-4 text-sm disabled:opacity-40">{busyKey === `schedule:${row.key}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}確認補課</button>
                          <button type="button" onClick={() => { setEditingRequestId(''); setTargetValue('') }} className="apple-button-outline min-h-10 gap-2 px-4 text-sm"><X className="h-4 w-4" />關閉</button>
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {canRequestLeave ? <button type="button" disabled={Boolean(busyKey)} onClick={() => void runAction(`leave:${row.key}`, { intent: 'request_leave', enrollmentId: row.enrollment.id, sessionDate: row.sessionDate })} className="apple-button-outline min-h-10 gap-2 px-4 text-sm text-amber-800 disabled:opacity-40">{busyKey === `leave:${row.key}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock3 className="h-4 w-4" />}請假</button> : null}
                      {row.makeup && ['leave_requested', 'scheduled', 'needs_reselection'].includes(row.makeup.status) && !isEditing ? <button type="button" onClick={() => openMakeupPicker(row)} className="apple-button-outline min-h-10 gap-2 px-4 text-sm text-blue-700"><RotateCcw className="h-4 w-4" />{row.makeup.status === 'scheduled' ? '更換補課' : '選擇補課'}</button> : null}
                      {row.makeup?.status === 'scheduled' ? <button type="button" disabled={Boolean(busyKey)} onClick={() => void runAction(`cancel-makeup:${row.key}`, { intent: 'cancel_makeup', enrollmentId: row.enrollment.id, requestId: row.makeup!.id })} className="apple-button-outline min-h-10 gap-2 px-4 text-sm disabled:opacity-40"><X className="h-4 w-4" />取消補課</button> : null}
                      {row.makeup && ['leave_requested', 'scheduled', 'needs_reselection'].includes(row.makeup.status) && canChangeBeforeClass ? <button type="button" disabled={Boolean(busyKey)} onClick={() => void runAction(`cancel-leave:${row.key}`, { intent: 'cancel_leave', enrollmentId: row.enrollment.id, requestId: row.makeup!.id })} className="min-h-10 rounded-lg px-3 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-40">取消請假</button> : null}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
          </div>
          {!othersOpen && hasHiddenSessions ? (
            <button type="button" aria-expanded="false" aria-controls="student-attendance-session-list" onClick={() => setOthersOpen(true)} className="flex w-full items-center justify-between gap-3 border-t border-black/5 px-4 py-4 text-left text-sm font-black text-apple-gray-800 transition hover:bg-apple-gray-50 sm:px-5">
              <span>查看其他課次</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-apple-gray-500 transition-transform" />
            </button>
          ) : null}
        </div>
      )}
    </section>
  )
}
