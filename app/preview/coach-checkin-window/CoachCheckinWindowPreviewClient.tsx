'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import CoachAttendanceClient, { type AttendancePayload } from '@/app/coach/attendance/CoachAttendanceClient'
import AdminCoachDuty, { type DutyItem as AdminDutyItem } from '@/components/admin/AdminCoachDuty'
import CoachDutyDetails, { type DutyItem } from '@/components/coach/CoachDutyDetails'
import { coachDutyMakeupOpen, coachDutyWindow } from '@/lib/coach-duty-policy'

type WindowState = 'open' | 'before' | 'after' | 'makeup'

function taipeiParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  }
}

function shiftDate(date: string, days: number) {
  const next = new Date(`${date}T12:00:00+08:00`)
  next.setUTCDate(next.getUTCDate() + days)
  return next.toISOString().slice(0, 10)
}

function clockFromMinutes(total: number) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total))
  const hours = String(Math.floor(clamped / 60)).padStart(2, '0')
  const minutes = String(clamped % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

function previewSession(state: WindowState, now = new Date()) {
  const taipei = taipeiParts(now)
  if (state === 'after') {
    return { sessionDate: shiftDate(taipei.date, -1), startTime: '19:00' }
  }
  if (state === 'before') {
    const startMinutes = Math.min(23 * 60 + 50, taipei.minutes + 90)
    return { sessionDate: taipei.date, startTime: clockFromMinutes(startMinutes) }
  }
  const startMinutes = Math.min(23 * 60 + 30, Math.max(taipei.minutes + 20, 45))
  return { sessionDate: taipei.date, startTime: clockFromMinutes(startMinutes) }
}

function dutyItem(sessionDate: string, startTime: string, now = new Date(), checked?: { state: 'on_time' | 'late' | 'makeup'; checkedInAt: string }): DutyItem {
  const window = coachDutyWindow(sessionDate, startTime, now)
  const makeupOpen = coachDutyMakeupOpen(sessionDate, now)
  return {
    id: checked ? `preview-duty-${checked.state}` : 'preview-duty',
    courseName: '預覽初階班',
    location: '預覽田徑場',
    sessionDate,
    startTime,
    scheduledCoachId: 'preview-coach',
    scheduledCoachName: '預覽教練',
    actualCoachId: 'preview-coach',
    actualCoachName: '預覽教練',
    coachRole: 'coach',
    leaveStatus: 'none',
    leaveReason: '',
    substituteCoachId: '',
    substituteCoachName: '',
    substituteResponse: 'none',
    adminStatus: 'not_required',
    attendanceState: checked?.state ?? (window.phase === 'open' ? 'check_in_open' : window.phase === 'upcoming' ? 'upcoming' : makeupOpen ? 'makeup_open' : 'not_checked_in'),
    checkedInAt: checked?.checkedInAt ?? '',
    punctuality: checked?.state === 'on_time' ? 'on_time' : checked ? 'late' : '',
    canViewCheckIn: true,
    canCheckIn: !checked && (window.phase === 'open' || makeupOpen),
    checkInOpensAt: window.opensAt?.toISOString() ?? '',
    canRequestLeave: true,
    canRespondSubstitute: false,
    managedByAdmin: false,
    isCancelled: false,
  }
}

function adminPreviewItem(partial: Partial<AdminDutyItem> & Pick<AdminDutyItem, 'id' | 'attendanceState' | 'checkedInAt'>): AdminDutyItem {
  return {
    seasonId: 'preview-season',
    seasonName: '預覽季度',
    courseName: '預覽初階班',
    courseSeasonCourseId: 'preview-course',
    sessionDate: '2026-12-21',
    startTime: '19:00',
    scheduledCoachId: 'preview-coach',
    scheduledCoachName: '預覽教練甲',
    actualCoachId: 'preview-coach',
    actualCoachName: '預覽教練甲',
    coachRole: 'coach',
    leaveStatus: 'none',
    leaveReason: '',
    recommendedSubstituteName: '',
    substituteCoachId: '',
    substituteCoachName: '',
    substituteResponse: 'none',
    adminStatus: 'not_required',
    adminReason: '',
    manualCorrection: false,
    salaryStatusLabel: '待設定課酬',
    isCancelled: false,
    ...partial,
  }
}

export default function CoachCheckinWindowPreviewClient() {
  const searchParams = useSearchParams()
  const requested = searchParams.get('window')
  const state: WindowState = requested === 'before' || requested === 'after' || requested === 'makeup' ? requested : 'open'
  const session = useMemo(() => previewSession(state === 'makeup' ? 'after' : state), [state])
  const [task, setTask] = useState<'check_in' | 'leave' | 'substitute'>('check_in')
  const item = dutyItem(session.sessionDate, session.startTime)
  const payload: AttendancePayload = {
    includesEveryOperatingClass: false,
    courses: [{
      seasonId: 'preview-season',
      seasonName: '預覽季度',
      seasonStatus: 'active',
      isCurrentSeason: true,
      courseSeasonCourseId: 'preview-course',
      courseSlug: 'preview-class',
      courseName: '預覽初階班',
      weekday: '週二',
      location: '預覽田徑場',
      meetingPoint: '預覽田徑場門口',
      startTime: session.startTime,
      classTime: `${session.startTime}（預覽）`,
      sessionDates: [session.sessionDate],
    }],
    focus: { courseId: 'preview-course', sessionDate: session.sessionDate, seasonId: 'preview-season' },
    enrollments: [{
      id: 'preview-student',
      season_id: 'preview-season',
      course_season_course_id: 'preview-course',
      course_slug: 'preview-class',
      home_course_name: '預覽初階班',
      name: '預覽學員',
      email: '',
      status: 'approved',
      billing_start_session_date: session.sessionDate,
      prior_attendance_claimed: false,
      attendance_verification_status: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
    }],
    attendance: [],
    checkins: [],
    makeups: [],
    cancellations: [],
  }

  return (
    <div className="min-h-screen bg-apple-gray-50">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        這是簽到時間預覽，使用假資料，不會寫入正式簽到或點名。
        可切換
        <a className="mx-1 underline" href="/preview/coach-checkin-window?window=before">窗口前</a>
        <a className="mx-1 underline" href="/preview/coach-checkin-window?window=open">窗口內</a>
        <a className="mx-1 underline" href="/preview/coach-checkin-window?window=after">窗口後</a>
        <a className="mx-1 underline" href="/preview/coach-checkin-window?window=makeup">隔天補簽</a>
      </div>
      <section className="px-4 py-6">
        <div className="container mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
          {([
            ['當天準時', dutyItem('2026-12-21', '19:00', new Date('2026-12-21T10:50:00.000Z'), { state: 'on_time', checkedInAt: '2026-12-21T10:50:00.000Z' })],
            ['當天遲到', dutyItem('2026-12-21', '19:00', new Date('2026-12-21T12:10:00.000Z'), { state: 'late', checkedInAt: '2026-12-21T12:10:00.000Z' })],
            ['隔天補簽', dutyItem('2026-12-21', '19:00', new Date('2026-12-22T02:10:00.000Z'), { state: 'makeup', checkedInAt: '2026-12-22T02:10:00.000Z' })],
          ] as const).map(([label, previewItem]) => (
            <div key={label} className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
              <p className="mb-3 text-xs font-black text-apple-blue">{label}</p>
              <CoachDutyDetails
                item={previewItem}
                coaches={[]}
                locationChoices={['預覽田徑場']}
                activeTask="check_in"
                onTaskChange={() => undefined}
                leaveReason=""
                invitedSubstituteId=""
                onLeaveReasonChange={() => undefined}
                onInvitedSubstituteChange={() => undefined}
                manualReason=""
                onManualReasonChange={() => undefined}
                onAction={() => undefined}
                savingKey=""
                onClose={() => undefined}
              />
            </div>
          ))}
        </div>
      </section>
      <section className="px-4 pb-6">
        <div className="container mx-auto max-w-5xl rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
          <p className="mb-3 text-xs font-black text-apple-blue">管理員查看補簽</p>
          <AdminCoachDuty
            previewItems={[
              adminPreviewItem({ id: 'preview-ontime', attendanceState: 'on_time', checkedInAt: '2026-12-21T10:50:00.000Z' }),
              adminPreviewItem({ id: 'preview-late', attendanceState: 'late', checkedInAt: '2026-12-21T12:10:00.000Z', scheduledCoachName: '預覽教練乙', actualCoachName: '預覽教練乙', scheduledCoachId: 'preview-coach-b', actualCoachId: 'preview-coach-b' }),
              adminPreviewItem({ id: 'preview-makeup', attendanceState: 'makeup', checkedInAt: '2026-12-22T02:10:00.000Z', scheduledCoachName: '預覽教練丙', actualCoachName: '預覽教練丙', scheduledCoachId: 'preview-coach-c', actualCoachId: 'preview-coach-c', courseName: '預覽進階班' }),
            ]}
            previewCoaches={[
              { id: 'preview-coach', name: '預覽教練甲', email: '' },
              { id: 'preview-coach-b', name: '預覽教練乙', email: '' },
              { id: 'preview-coach-c', name: '預覽教練丙', email: '' },
            ]}
          />
        </div>
      </section>
      <section className="px-4 py-6">
        <div className="container mx-auto max-w-3xl rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
          <p className="text-xs font-black text-apple-blue">教練自己簽到</p>
          <CoachDutyDetails
            item={item}
            coaches={[]}
            locationChoices={['預覽田徑場']}
            activeTask={task}
            onTaskChange={setTask}
            leaveReason=""
            invitedSubstituteId=""
            onLeaveReasonChange={() => undefined}
            onInvitedSubstituteChange={() => undefined}
            manualReason=""
            onManualReasonChange={() => undefined}
            onAction={() => undefined}
            savingKey=""
            onClose={() => undefined}
          />
        </div>
      </section>
      <CoachAttendanceClient
        previewPayload={payload}
        initialCourseId="preview-course"
        initialSessionDate={session.sessionDate}
      />
    </div>
  )
}
