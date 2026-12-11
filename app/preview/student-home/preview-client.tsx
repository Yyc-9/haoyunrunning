'use client'

import { useMemo, useState } from 'react'
import MedalRow from '@/components/MedalRow'
import PointShopPanel from '@/components/PointShopPanel'
import RaceResultUpload from '@/components/RaceResultUpload'
import StudentClassHome from '@/components/StudentClassHome'
import { medalsForDisplay } from '@/lib/achievement-catalog'
import { rankByPoints, redemptionQueueLabel } from '@/lib/student-medals'
import type { CourseAttendanceRecord, StudentAttendanceCourse, StudentAttendanceEnrollment } from '@/lib/course-attendance'

const today = '2026-12-11'
const beforeClass = '2026-12-11T16:00:00+08:00'
const duringClass = '2026-12-11T19:00:00+08:00'
const courseId = 'sample-early'
const enrollmentId = 'sample-enrollment'

const course = {
  seasonId: 'sample-season',
  seasonName: '範例季度',
  courseSeasonCourseId: courseId,
  courseSlug: 'sample-hsinchu',
  courseName: '範例週三新竹早鳥班',
  weekday: '週三',
  classTime: '19:00',
  startTime: '19:00',
  location: '新竹市',
  sessionDates: ['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25'],
  capacity: 20,
  approvedCount: 2,
  scheduledMakeupCounts: {},
} satisfies StudentAttendanceCourse

const enrollment = {
  id: enrollmentId,
  seasonId: 'sample-season',
  courseSeasonCourseId: courseId,
  courseSlug: course.courseSlug,
  courseName: course.courseName,
  name: '範例學員',
  email: 'sample-student@example.invalid',
} satisfies StudentAttendanceEnrollment

const attendance = [{
  id: 'sample-present',
  course_season_course_id: courseId,
  session_date: '2026-11-06',
  enrollment_id: enrollmentId,
  status: 'present',
  note: '【代打】',
  marked_at: '2026-11-06T12:00:00+08:00',
  updated_at: '2026-11-06T12:00:00+08:00',
}] satisfies CourseAttendanceRecord[]

const payload = {
  season: { id: 'sample-season', name: '範例季度', code: 'SAMPLE', endsOn: '2026-12-31' },
  courses: [course],
  enrollments: [enrollment],
  attendance,
  cancellations: [{ id: 'sample-cancel', course_season_course_id: courseId, session_date: '2026-11-27', reason: '颱風停課' }],
  checkins: [{ enrollment_id: enrollmentId, course_season_course_id: courseId, session_date: '2026-11-13', checked_in_at: '2026-11-13T11:00:00+08:00' }],
}

const plan = {
  title: '節奏跑 6 公里',
  body: '熱身 15 分鐘後，以穩定配速完成 6 公里。課後慢跑收操。',
  sessionDate: today,
  startTime: '19:00',
}

export default function StudentHomePreview() {
  const [earned, setEarned] = useState(['runner-profile', 'first-course'])
  const medals = useMemo(() => medalsForDisplay(earned.map((slug) => ({ slug, earned: true, reason: '範例資料已解鎖' }))), [earned])
  const points = medals.filter((medal) => medal.earned).reduce((sum, medal) => sum + medal.points, 0)
  const ranking = rankByPoints([
    { id: 'sample-a', name: '範例跑者甲', points: 80 },
    { id: 'sample-me', name: '範例學員', points },
    { id: 'sample-b', name: '範例跑者乙', points: 20 },
  ]).map((row) => ({ rank: row.rank, name: row.name, points: row.points, mine: row.id === 'sample-me' }))

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section id="locked">
        <h2 className="mb-3 text-lg font-black">尚未打卡</h2>
        <StudentClassHome preview={{ attendance: payload, plan, now: beforeClass, unlocked: false }} />
      </section>
      <section id="unlocked">
        <h2 className="mb-3 text-lg font-black">GPS 打卡成功後</h2>
        <p className="mb-3 text-sm leading-6 text-apple-gray-600">還沒到上課前 1 小時，課表已因打卡解鎖。官方到課與剩餘課次維持原樣，因為自己打卡不算到課。</p>
        <StudentClassHome preview={{ attendance: payload, plan, now: beforeClass, unlocked: true }} />
      </section>
      <section id="gps">
        <h2 className="mb-3 text-lg font-black">打卡時間內</h2>
        <p className="mb-3 text-sm leading-6 text-apple-gray-600">這個按鈕只讀 GPS。失敗時沒有手動欄位。</p>
        <StudentClassHome preview={{ attendance: payload, plan, now: duringClass, unlocked: false }} />
      </section>
      <section id="medals" className="apple-card p-5">
        <h2 className="text-2xl font-black">我的頁 · 榮耀勳章</h2>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">未解鎖是灰色剪影，解鎖後變彩色。四條線是資料完善、首次報名、日常打卡、比賽成績。</p>
        <div className="mt-4">
          <MedalRow medals={medals} />
        </div>
        <div className="mt-4">
          <RaceResultUpload onPreview={() => setEarned((current) => current.includes('first-finish') ? current : [...current, 'first-finish'])} />
        </div>
      </section>
      <section id="points" className="apple-card p-5">
        <PointShopPanel sample={{ points, ranking, className: course.courseName, coachName: '範例教練', coachIds: ['sample-coach'] }} />
      </section>
      <section id="fallback" className="apple-card p-5">
        <h2 className="text-xl font-black">沒有教練時</h2>
        <p className="mt-2 text-sm leading-6 text-apple-gray-700">{redemptionQueueLabel({ assignee: 'super_admin', className: '', coachName: '' })}。公開網站不會顯示這筆範例兌換。</p>
        <PointShopPanel sample={{ points, ranking, className: '', coachName: '', coachIds: [] }} />
      </section>
    </div>
  )
}
