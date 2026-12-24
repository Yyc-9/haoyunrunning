'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarCheck2, LockKeyhole, MapPin } from 'lucide-react'
import { attendanceVerification, openCheckinSession, type StudentCheckin } from '@/lib/student-checkin'
import { classPlanVisible } from '@/lib/class-session-plan'
import { CLASS_SESSION_PLAN_ENABLED, STUDENT_GPS_CHECKIN_ENABLED } from '@/lib/class-session-features'
import { STUDENT_GPS_CHECKIN_HINT, STUDENT_GPS_CHECKIN_SUCCESS } from '@/lib/student-gps-points'
import {
  formatAttendanceDate,
  taipeiDateKey,
  type CourseAttendanceRecord,
  type CourseSessionCancellation,
  type StudentAttendanceCourse,
  type StudentAttendanceEnrollment,
} from '@/lib/course-attendance'
import { displayCourseTime } from '@/lib/course-sort'
import { readStudentGps, studentGpsFailureMessage } from '@/lib/student-gps-client'
import { attendanceHistory, classSessionBalance } from '@/lib/student-home'
import { supabase } from '@/lib/supabase'

type AttendancePayload = {
  season?: { id: string; name: string; code: string; endsOn: string }
  courses?: StudentAttendanceCourse[]
  enrollments?: StudentAttendanceEnrollment[]
  attendance?: CourseAttendanceRecord[]
  cancellations?: CourseSessionCancellation[]
  checkins?: StudentCheckin[]
  error?: string
  message?: string
}

type ClassPlan = { title: string; body: string; sessionDate: string; startTime: string }

type PreviewHome = {
  attendance: AttendancePayload
  plan: ClassPlan | null
  now: string
  unlocked: boolean
}

const officialLabel = { present: '到課', excused: '請假', deducted: '已扣除' } as const

async function getAccessToken() {
  const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
  if (!session?.access_token) throw new Error('登入狀態已失效，請重新登入。')
  return session.access_token
}

export default function StudentClassHome({ preview }: { preview?: PreviewHome } = {}) {
  const [payload, setPayload] = useState<AttendancePayload>(preview?.attendance ?? {})
  const [plan, setPlan] = useState<ClassPlan | null>(preview?.plan ?? null)
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(() => preview?.now ? new Date(preview.now) : new Date())

  useEffect(() => {
    if (preview) return
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [preview])

  const loadPlans = useCallback(async (token: string) => {
    const response = await fetch('/api/student/training-plans', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
    const body = await response.json().catch(() => ({})) as { plans?: Array<{ day_label?: string; workout_date?: string; title?: string; target?: string }> }
    if (!response.ok) return
    const today = taipeiDateKey()
    const visible = (body.plans ?? []).find((item) => item.day_label === '本堂' && item.workout_date === today)
    setPlan(visible ? { title: visible.title || '今天的課表', body: visible.target || '', sessionDate: today, startTime: '' } : null)
  }, [])

  const loadAttendance = useCallback(async () => {
    if (preview) return
    try {
      const token = await getAccessToken()
      const response = await fetch('/api/student/attendance', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
      const next = await response.json().catch(() => ({})) as AttendancePayload
      if (!response.ok) throw new Error(next.error || '讀取課表失敗。')
      setPayload(next)
      await loadPlans(token)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '讀取課表失敗。')
    }
  }, [loadPlans, preview])

  useEffect(() => {
    if (preview) return
    void loadAttendance()
  }, [loadAttendance, preview])

  const today = taipeiDateKey(now)
  const enrollment = payload.enrollments?.[0]
  const course = payload.courses?.find((item) => item.courseSeasonCourseId === enrollment?.courseSeasonCourseId) ?? payload.courses?.[0]
  const startTime = course?.startTime || course?.classTime || ''
  const cancelled = useMemo(() => new Set((payload.cancellations ?? []).filter((item) => item.course_season_course_id === course?.courseSeasonCourseId).map((item) => item.session_date)), [course?.courseSeasonCourseId, payload.cancellations])
  const records = useMemo(() => (payload.attendance ?? []).filter((item) => item.enrollment_id === enrollment?.id && item.course_season_course_id === course?.courseSeasonCourseId).map((item) => ({ sessionDate: item.session_date, status: item.status })), [course?.courseSeasonCourseId, enrollment?.id, payload.attendance])
  const checkins = useMemo(() => new Set((payload.checkins ?? []).filter((item) => item.enrollment_id === enrollment?.id && item.course_season_course_id === course?.courseSeasonCourseId).map((item) => item.session_date)), [course?.courseSeasonCourseId, enrollment?.id, payload.checkins])
  const openSession = course ? openCheckinSession({ sessionDates: course.sessionDates, cancelledDates: cancelled, startTime, now }) : null
  const localUnlock = Boolean(course && unlocked[`${course.courseSeasonCourseId}:${today}`])
  const checkedToday = Boolean(preview?.unlocked) || localUnlock || Boolean(course && checkins.has(today))
  const withinHour = Boolean(course) && classPlanVisible({ sessionDate: today, startTime, now, published: true, gpsUnlocked: false })
  const balance = course ? classSessionBalance({ sessionDates: course.sessionDates, cancelledDates: cancelled, records }) : null
  const history = course ? attendanceHistory({ sessionDates: course.sessionDates, cancelledDates: cancelled, records, checkins, today }) : []
  const visiblePlan = preview ? ((preview.unlocked || localUnlock || withinHour) ? preview.plan : null) : plan

  async function checkIn() {
    if (!course || !enrollment || !openSession) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const position = await readStudentGps()
      if (preview) {
        setUnlocked((current) => ({ ...current, [`${course.courseSeasonCourseId}:${openSession}`]: true }))
        setMessage(STUDENT_GPS_CHECKIN_SUCCESS)
        return
      }
      const token = await getAccessToken()
      const response = await fetch(`/api/student/attendance?seasonId=${encodeURIComponent(payload.season?.id ?? '')}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'check_in',
          enrollmentId: enrollment.id,
          courseSeasonCourseId: course.courseSeasonCourseId,
          sessionDate: openSession,
          latitude: position.latitude,
          longitude: position.longitude,
        }),
      })
      const result = await response.json().catch(() => ({})) as { error?: string; message?: string }
      if (!response.ok) throw new Error(result.error || studentGpsFailureMessage)
      setMessage(result.message || STUDENT_GPS_CHECKIN_SUCCESS)
      await loadAttendance()
    } catch (checkError) {
      setError(checkError instanceof Error ? checkError.message : studentGpsFailureMessage)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="學員主界面" className="mb-6 space-y-4">
      {STUDENT_GPS_CHECKIN_ENABLED ? <div className="apple-card p-5 md:p-6">
        <p className="text-sm font-semibold text-apple-blue">{course?.courseName || '今天的課'}</p>
        <h2 className="mt-1 text-2xl font-black text-apple-gray-900">打卡</h2>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">{STUDENT_GPS_CHECKIN_HINT}</p>
        <button
          type="button"
          disabled={!openSession || busy || checkedToday}
          onClick={() => void checkIn()}
          className="apple-button-primary mt-4 min-h-14 w-full gap-2 text-base disabled:opacity-50"
        >
          <MapPin className="h-5 w-5" />
          {checkedToday ? '今天已打卡' : busy ? '正在取得 GPS…' : openSession ? 'GPS 打卡' : '尚未到打卡時間'}
        </button>
        {error ? <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold leading-6 text-red-800">{error}</p> : null}
        {message ? <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold leading-6 text-emerald-800">{message}</p> : null}
      </div> : null}

      {CLASS_SESSION_PLAN_ENABLED ? <div className="apple-card p-5 md:p-6">
        <h2 className="text-2xl font-black text-apple-gray-900">今天的課表</h2>
        {visiblePlan ? (
          <div className="mt-4 rounded-2xl bg-black p-5 text-white">
            <p className="text-sm text-white/60">{course ? `${formatAttendanceDate(today)} · ${displayCourseTime(startTime)}` : '本堂'}</p>
            <p className="mt-2 text-2xl font-black">{visiblePlan.title}</p>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-white/80">{visiblePlan.body}</p>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-black/15 bg-apple-gray-100 p-5">
            <LockKeyhole className="h-5 w-5 text-apple-gray-500" />
            <p className="mt-3 font-black text-apple-gray-900">{withinHour || preview?.unlocked || localUnlock ? '教練尚未發布這堂課表。' : '當天課表尚未解鎖。'}</p>
            <p className="mt-2 text-sm leading-6 text-apple-gray-600">GPS 打卡成功會立刻打開已發布的課表；否則於上課前 1 小時開放。</p>
          </div>
        )}
      </div> : null}

      <div className="apple-card p-5 md:p-6">
        <h2 className="flex items-center gap-2 text-2xl font-black text-apple-gray-900"><CalendarCheck2 className="h-6 w-6" />歷史到課與剩餘課次</h2>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">到課紀錄只看教練點名。停課不扣除課次。</p>
        {balance ? (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['本季課次', balance.total],
              ['教練點名到課', balance.present],
              ['已扣除', balance.deducted],
              ['剩餘課次', balance.remaining],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-apple-gray-100 p-3">
                <dt className="text-xs font-bold text-apple-gray-500">{label}</dt>
                <dd className="mt-1 text-2xl font-black text-apple-gray-900">{value}</dd>
              </div>
            ))}
          </dl>
        ) : <p className="mt-4 text-sm text-apple-gray-600">目前沒有可顯示的班級課次。</p>}
        <ul className="mt-4 space-y-2">
          {history.length === 0 ? <li className="rounded-xl bg-apple-gray-100 p-4 text-sm text-apple-gray-600">還沒有過去的課次。</li> : history.map((row) => (
            <li key={row.sessionDate} className="rounded-xl border border-black/10 p-3">
              <p className="font-black text-apple-gray-900">{formatAttendanceDate(row.sessionDate)}</p>
              <p className="mt-1 text-sm text-apple-gray-600">
                {row.cancelled ? '停課，不扣除課次。' : row.status ? `教練點名：${officialLabel[row.status]}` : '教練尚未點名'}
                {STUDENT_GPS_CHECKIN_ENABLED && row.studentCheckedIn ? ` · ${attendanceVerification(true, row.status)}` : ''}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
