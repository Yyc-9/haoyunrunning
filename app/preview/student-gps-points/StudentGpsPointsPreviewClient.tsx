'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { MapPin } from 'lucide-react'
import PointShopPanel from '@/components/PointShopPanel'
import StudentClassHome from '@/components/StudentClassHome'
import { studentCheckinOpen } from '@/lib/student-checkin'
import { readStudentGps, studentGpsFailureMessage } from '@/lib/student-gps-client'
import {
  PREVIEW_GPS_CHECKIN_ATTENDANCE_NOTE,
  livePointGiftCosts,
  previewAvailablePoints,
  previewAwardGpsCheckin,
  previewClassPlanUnlockedByGps,
  previewDailyCheckinMedalPoints,
  previewPointGifts,
  previewSampleMedals,
  type PreviewGpsCheckin,
} from '@/lib/student-gps-points-preview'

const SAMPLE = {
  enrollmentId: 'preview-enrollment',
  courseSeasonCourseId: 'preview-course',
  courseName: '預覽初階班',
  location: '預覽田徑場',
  startTime: '19:00',
  studentName: '預覽學員',
}

function taipeiDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

function previewNow(state: string | null) {
  const today = taipeiDateKey()
  if (state === 'closed') return new Date(`${today}T12:00:00+08:00`)
  return new Date(`${today}T19:00:00+08:00`)
}

export default function StudentGpsPointsPreviewClient() {
  const searchParams = useSearchParams()
  const state = searchParams.get('state')
  const now = useMemo(() => previewNow(state), [state])
  const sessionDate = taipeiDateKey(now)
  const windowOpen = studentCheckinOpen(sessionDate, SAMPLE.startTime, now)
  const [checkins, setCheckins] = useState<PreviewGpsCheckin[]>(() => (
    state === 'checked'
      ? [{ enrollmentId: SAMPLE.enrollmentId, courseSeasonCourseId: SAMPLE.courseSeasonCourseId, sessionDate }]
      : []
  ))
  const [spent, setSpent] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(state === 'gps-fail' ? studentGpsFailureMessage : '')
  const [message, setMessage] = useState(state === 'checked' ? 'GPS 打卡成功，已獲得 1 積分。當天課表不會因此解鎖。' : '')
  const [orders, setOrders] = useState<string[]>([])
  const checkedIn = checkins.some((item) => item.sessionDate === sessionDate)
  const balance = previewAvailablePoints({ medalSlugs: previewSampleMedals, checkins, spent })
  const planUnlocked = previewClassPlanUnlockedByGps()

  function applyCheckin(latitude: unknown, longitude: unknown) {
    const result = previewAwardGpsCheckin({
      checkins,
      next: {
        enrollmentId: SAMPLE.enrollmentId,
        courseSeasonCourseId: SAMPLE.courseSeasonCourseId,
        sessionDate,
      },
      sessionDate,
      startTime: SAMPLE.startTime,
      now,
      latitude,
      longitude,
    })
    setCheckins(result.checkins)
    setMessage(result.ok ? result.message : '')
    setError(result.ok ? '' : result.message)
  }

  async function checkInWithDeviceGps() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const position = await readStudentGps()
      applyCheckin(position.latitude, position.longitude)
    } catch (gpsError) {
      setError(gpsError instanceof Error ? gpsError.message : studentGpsFailureMessage)
    } finally {
      setBusy(false)
    }
  }

  function checkInWithPreviewGps() {
    setBusy(true)
    setError('')
    setMessage('')
    applyCheckin(25.033, 121.5654)
    setBusy(false)
  }

  function redeem(slug: string) {
    const gift = previewPointGifts.find((item) => item.slug === slug)
    if (!gift) return
    if (balance.available < gift.cost) {
      setError('積分還不夠兌換這項禮品。')
      return
    }
    setSpent((current) => current + gift.cost)
    setOrders((current) => [...current, gift.name])
    setError('')
    setMessage(`預覽兌換「${gift.name}」只改這一頁的假資料，沒有寫入資料庫。`)
  }

  return (
    <div className="min-h-screen bg-apple-gray-50 px-4 pb-24 pt-24">
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold leading-6 text-amber-950">
          這是預覽，使用假資料，不必登入，也不會寫入共用資料庫。下面同時放了正式學員打卡元件與正式積分商店，方便核對上線規則。課堂課表上傳仍關閉。
        </p>

        <section className="apple-card p-5 md:p-6" data-testid="preview-assumptions">
          <p className="text-xs font-bold text-apple-blue">PREVIEW RULES</p>
          <h1 className="mt-1 text-2xl font-black text-apple-gray-900">學員 GPS 打卡改為拿積分</h1>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-apple-gray-700">
            <li>每次成功 GPS 打卡得 1 積分，計入既有學員積分。</li>
            <li>同一學員同一堂課只記一次打卡，再按也不會再加 1 分。</li>
            <li>打卡時間沿用現況：開課前 15 分鐘至開課後 15 分鐘（台北時間）。</li>
            <li>GPS 驗證沿用現況：必須取得有效經緯度；失敗不能改用手填。目前沒有核對是否站在上課地點。</li>
            <li>既有積分仍來自勳章。日常打卡勳章仍是第一次 GPS 打卡給一次 10 分；這次預覽另外每次打卡加 1 分，不改勳章分數。</li>
            <li>功能若正式上線，預設不把過去已保存的打卡補發積分。</li>
            <li>GPS 打卡後不顯示、也不解鎖當天課表。教練沒有開課前上傳或發送課表。</li>
            <li>{PREVIEW_GPS_CHECKIN_ATTENDANCE_NOTE}</li>
          </ul>
        </section>

        <section data-testid="live-student-checkin">
          <h2 className="mb-3 text-xl font-black">正式學員打卡元件</h2>
          <StudentClassHome preview={{
            now: `${sessionDate}T19:00:00+08:00`,
            unlocked: false,
            plan: { title: '預覽課表', body: '這份課表不應出現。', sessionDate, startTime: SAMPLE.startTime },
            attendance: {
              season: { id: 'preview-season', name: '預覽季度', code: 'preview', endsOn: '2026-12-31' },
              courses: [{
                seasonId: 'preview-season',
                seasonName: '預覽季度',
                courseSeasonCourseId: SAMPLE.courseSeasonCourseId,
                courseSlug: 'preview-class',
                courseName: SAMPLE.courseName,
                weekday: '週三',
                classTime: SAMPLE.startTime,
                startTime: SAMPLE.startTime,
                location: SAMPLE.location,
                sessionDates: [sessionDate],
                capacity: 20,
                approvedCount: 1,
                scheduledMakeupCounts: {},
              }],
              enrollments: [{
                id: SAMPLE.enrollmentId,
                seasonId: 'preview-season',
                courseSeasonCourseId: SAMPLE.courseSeasonCourseId,
                courseSlug: 'preview-class',
                courseName: SAMPLE.courseName,
                name: SAMPLE.studentName,
                email: '',
              }],
              attendance: [],
              cancellations: [],
              checkins: [],
            },
          }} />
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="preview-gps-checkin">
          <p className="text-sm font-semibold text-apple-blue">{SAMPLE.courseName}</p>
          <h2 className="mt-1 text-2xl font-black text-apple-gray-900">GPS 打卡</h2>
          <p className="mt-2 text-sm leading-6 text-apple-gray-600">
            {sessionDate} · {SAMPLE.startTime} · {SAMPLE.location}。成功後得到 1 積分。自己打卡不算正式到課。
          </p>
          <p className="mt-2 text-sm font-bold text-apple-gray-800" data-testid="preview-checkin-window">
            {windowOpen ? '現在在打卡時間內。' : '現在不在打卡時間內。'}
          </p>
          <button
            type="button"
            disabled={!windowOpen || busy || checkedIn}
            onClick={() => void checkInWithDeviceGps()}
            className="apple-button-primary mt-4 min-h-14 w-full gap-2 text-base disabled:opacity-50"
          >
            <MapPin className="h-5 w-5" />
            {checkedIn ? '這堂已打卡' : busy ? '正在取得 GPS…' : windowOpen ? 'GPS 打卡' : '尚未到打卡時間'}
          </button>
          <button
            type="button"
            data-testid="preview-simulate-gps"
            disabled={!windowOpen || busy || checkedIn}
            onClick={checkInWithPreviewGps}
            className="mt-3 min-h-12 w-full rounded-xl border border-black/10 bg-white text-sm font-black text-apple-gray-800 disabled:opacity-50"
          >
            預覽用：模擬 GPS 成功
          </button>
          <p className="mt-2 text-xs leading-5 text-apple-gray-500">
            模擬按鈕只存在這個預覽頁，方便沒有現場定位時查看結果。正式流程仍要裝置 GPS 成功。
          </p>
          {error ? <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold leading-6 text-red-800">{error}</p> : null}
          {message ? <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold leading-6 text-emerald-800" data-testid="preview-checkin-message">{message}</p> : null}
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="preview-points">
          <p className="text-xs font-bold text-apple-blue">POINTS</p>
          <h2 className="mt-1 text-2xl font-black text-apple-gray-900">目前積分</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['勳章積分', previewAvailablePoints({ medalSlugs: previewSampleMedals, checkins: [] }).earned],
              ['GPS 打卡積分', balance.gpsPoints],
              ['已兌換', balance.spent],
              ['可用積分', balance.available],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-apple-gray-100 p-3">
                <dt className="text-xs font-bold text-apple-gray-500">{label}</dt>
                <dd className="mt-1 text-2xl font-black text-apple-gray-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm leading-6 text-apple-gray-600">
            假資料學員已有「跑者名片」{20} 分與「初次集結」{40} 分。日常打卡勳章若之後取得，仍一次加 {previewDailyCheckinMedalPoints} 分。
          </p>
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="preview-no-class-plan">
          <h2 className="text-2xl font-black text-apple-gray-900">當天課表</h2>
          {planUnlocked ? (
            <p>這段不應出現。</p>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-black/15 bg-apple-gray-100 p-5">
              <p className="font-black text-apple-gray-900">GPS 打卡不會打開當天課表。</p>
              <p className="mt-2 text-sm leading-6 text-apple-gray-600">
                課堂課表上傳與發送維持取消。打卡成功後這裡仍不顯示課表內容。
              </p>
            </div>
          )}
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="preview-official-attendance">
          <h2 className="text-2xl font-black text-apple-gray-900">正式到課</h2>
          <p className="mt-2 text-sm leading-6 text-apple-gray-600">
            {checkedIn ? '預覽學員已完成 GPS 打卡。' : '預覽學員尚未 GPS 打卡。'}
            教練點名：尚未點名。剩餘課次與到課率只看教練點名。
          </p>
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="preview-coach-no-plan">
          <p className="text-xs font-bold text-apple-blue">COACH</p>
          <h2 className="mt-1 text-2xl font-black text-apple-gray-900">教練本堂</h2>
          <p className="mt-2 text-sm leading-6 text-apple-gray-600">
            {SAMPLE.courseName} · {sessionDate} {SAMPLE.startTime}。教練仍可自己簽到並幫學生點名。
          </p>
          <div className="mt-4 rounded-2xl bg-apple-gray-100 p-4">
            <p className="font-black text-apple-gray-900">沒有開課前上傳或發送課表。</p>
            <p className="mt-2 text-sm leading-6 text-apple-gray-600">這個預覽不提供課表標題、內容或發布按鈕。</p>
          </div>
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="preview-point-shop">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-apple-blue">POINTS</p>
              <h2 className="mt-1 text-2xl font-black text-apple-gray-900">積分與兌換</h2>
            </div>
            <p className="text-sm font-black" data-testid="preview-shop-balance">可用 {balance.available} 分</p>
          </div>
          <p className="mt-3 text-sm leading-6 text-apple-gray-600">
            兌換門檻：好運貼紙 90 分、能量膠 500 分、毛巾 1000 分。正式目錄現在也是貼紙 {livePointGiftCosts.find((gift) => gift.slug === 'sticker')?.cost} 分、能量膠 {livePointGiftCosts.find((gift) => gift.slug === 'gel')?.cost} 分、毛巾 {livePointGiftCosts.find((gift) => gift.slug === 'towel')?.cost} 分。兌換不付款，也不進財務對帳。
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {previewPointGifts.map((gift) => (
              <li key={gift.slug} className="rounded-xl border border-black/10 p-4" data-testid={`preview-gift-${gift.slug}`}>
                <p className="font-black">{gift.name}</p>
                <p className="mt-1 text-sm text-apple-gray-600">{gift.cost} 分 · {gift.note}</p>
                <button
                  type="button"
                  disabled={balance.available < gift.cost}
                  onClick={() => redeem(gift.slug)}
                  className="apple-button-primary mt-3 min-h-11 w-full text-sm disabled:opacity-40"
                >
                  兌換
                </button>
              </li>
            ))}
          </ul>
          {orders.length ? (
            <ul className="mt-4 space-y-2" aria-label="本次預覽兌換">
              {orders.map((name) => <li key={name} className="rounded-xl bg-apple-gray-100 p-3 text-sm font-black">{name} · 只留在預覽</li>)}
            </ul>
          ) : null}
        </section>

        <section className="apple-card p-5 md:p-6" data-testid="live-point-shop">
          <h2 className="mb-3 text-xl font-black">正式積分商店元件</h2>
          <PointShopPanel sample={{
            points: balance.available,
            ranking: [{ rank: 1, name: SAMPLE.studentName, points: balance.available, mine: true }],
            className: SAMPLE.courseName,
            coachName: '預覽教練',
            coachIds: ['preview-coach'],
          }} />
        </section>
      </div>
    </div>
  )
}
