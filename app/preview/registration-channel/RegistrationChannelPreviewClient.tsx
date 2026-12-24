'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CalendarCheck2, CheckCircle2, UserRound } from 'lucide-react'
import RegistrationChannelQuestion from '@/components/registration/RegistrationChannelQuestion'
import { defaultCoachPublicProfiles } from '@/lib/coach-profiles'
import {
  calculateCourseRegistrationQuote,
  defaultCourseBillingConfig,
  formatTwd,
  type CourseRegistrationQuote,
} from '@/lib/course-pricing'
import {
  emptyRegistrationChannelAnswer,
  referrerEmailFromChannel,
  registrationChannelCoachOptions,
  type RegistrationChannelAnswer,
} from '@/lib/registration-channel'

const SAMPLE_COURSE = {
  name: '預覽週三臺北夜跑班',
  period: '1/7 - 3/25',
  location: '臺北市',
  weekday: '週三',
  classTime: '19:30',
}

const SAMPLE_STUDENT = {
  name: '預覽新生',
  email: 'preview.new@example.com',
  phone: '0900000000',
  lineId: 'preview-new-student',
  emergencyContactName: '預覽聯絡人',
  emergencyContactPhone: '0900000001',
  recentChallenge: '無',
  recentGoal: '完成 10K',
  injuryHistory: '無',
  runningStatus: '每週慢跑兩次',
}

const SAMPLE_RETURNING_EMAIL = 'returning.preview@example.com'
const PREVIEW_NOW = new Date('2026-12-20T04:00:00.000Z')

const billingConfig = defaultCourseBillingConfig(SAMPLE_COURSE, '2027Q1')

function quoteFor(referrerVerified: boolean, referrerProvided: boolean): CourseRegistrationQuote {
  return calculateCourseRegistrationQuote({
    config: billingConfig,
    isReturning: false,
    referrerProvided,
    referrerVerified,
    now: PREVIEW_NOW,
  })
}

function initialAnswer(scene: string | null): RegistrationChannelAnswer {
  if (scene === 'coach') {
    return { channel: 'coach_referral', coachKey: 'chenShengQi', coachName: '總教練 陳盛琦', referrerEmail: '' }
  }
  if (scene === 'referral') {
    return { channel: 'returning_student_referral', coachKey: '', coachName: '', referrerEmail: SAMPLE_RETURNING_EMAIL }
  }
  return emptyRegistrationChannelAnswer()
}

function SampleField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-bold text-apple-gray-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-apple-gray-900">{value}</p>
    </div>
  )
}

export default function RegistrationChannelPreviewClient() {
  const searchParams = useSearchParams()
  const scene = searchParams.get('scene')
  const coaches = useMemo(
    () => registrationChannelCoachOptions(Object.values(defaultCoachPublicProfiles)),
    [],
  )
  const [answer, setAnswer] = useState<RegistrationChannelAnswer>(() => initialAnswer(scene))

  useEffect(() => {
    setAnswer(initialAnswer(scene))
  }, [scene])

  const referrerEmail = referrerEmailFromChannel(answer)
  const referrerVerified = referrerEmail === SAMPLE_RETURNING_EMAIL
  const quote = quoteFor(referrerVerified, Boolean(referrerEmail))
  const standardQuote = quoteFor(false, false)

  return (
    <main className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
        預覽 · 示例資料 · 不寫入資料庫 · 正式報名頁尚未改動
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
        <Link href="/preview/registration-channel" className="rounded-full border border-black/10 px-3 py-1.5">填完資料後</Link>
        <Link href="/preview/registration-channel?scene=coach" className="rounded-full border border-black/10 px-3 py-1.5">教練推薦</Link>
        <Link href="/preview/registration-channel?scene=referral" className="rounded-full border border-black/10 px-3 py-1.5">舊生推薦</Link>
        <Link href="/preview/admin-channel-overview" className="rounded-full border border-black/10 px-3 py-1.5">總覽渠道統計</Link>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-black/10 bg-white">
        <div className="border-b border-black/10 px-5 py-5 sm:px-8">
          <p className="text-xs font-bold text-apple-blue">網站報名表 · 新生預覽</p>
          <h1 className="mt-1 text-xl font-black text-apple-gray-950">報名資料</h1>
          <p className="mt-2 text-sm leading-6 text-apple-gray-600">以下為示例新生已填完的報名資料。報名渠道放在全部資料之後。舊生報名流程維持現況，不會出現這題。</p>
        </div>

        <div className="space-y-6 px-5 py-6 sm:px-8">
          <div className="flex items-center gap-2"><UserRound className="h-5 w-5 text-apple-blue" /><h2 className="text-lg font-black">學員身份</h2></div>
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-black">本次將以新生身份報名</p>
                <p className="mt-1 text-sm leading-6 opacity-80">系統依登入信箱 {SAMPLE_STUDENT.email} 自動核對。此信箱為示例，不是真實學員資料。</p>
              </div>
            </div>
          </div>

          <section className="rounded-lg border border-black/10 p-4">
            <div className="flex items-start gap-3">
              <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-apple-blue" />
              <div>
                <h2 className="font-black">本期計費起始課次</h2>
                <p className="mt-1 text-sm text-apple-gray-600">{SAMPLE_COURSE.name} · {SAMPLE_COURSE.period} · {SAMPLE_COURSE.location}</p>
              </div>
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <SampleField label="學員姓名" value={SAMPLE_STUDENT.name} />
            <SampleField label="手機電話" value={SAMPLE_STUDENT.phone} />
            <SampleField label="LINE ID" value={SAMPLE_STUDENT.lineId} />
            <SampleField label="緊急聯絡人姓名" value={SAMPLE_STUDENT.emergencyContactName} />
            <SampleField label="緊急聯絡人聯絡電話" value={SAMPLE_STUDENT.emergencyContactPhone} />
            <SampleField label="近期挑戰" value={SAMPLE_STUDENT.recentChallenge} />
            <SampleField label="近期目標" value={SAMPLE_STUDENT.recentGoal} />
            <SampleField label="病史或運動傷害" value={SAMPLE_STUDENT.injuryHistory} />
            <SampleField label="跑步近況" value={SAMPLE_STUDENT.runningStatus} />
          </div>

          <p className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-800">
            原本獨立的「推薦人信箱」已併入下方「舊生推薦」。新生不必在兩個地方重複填寫。
          </p>

          <RegistrationChannelQuestion answer={answer} coaches={coaches} onChange={setAnswer} />

          <section id="registration-quote-preview" className="rounded-lg border border-black/10 bg-apple-gray-50 p-4" aria-live="polite">
            <p className="text-xs font-bold text-apple-gray-500">系統核算匯款總金額（示例）</p>
            <p className="mt-2 text-3xl font-black text-apple-gray-950">{quote.amountText}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-white px-3 py-1.5 text-apple-gray-700">新生</span>
              <span className="rounded-full bg-blue-50 px-3 py-1.5 text-blue-800">本期完整報名</span>
            </div>
            {quote.referrerStatus === 'verified' ? (
              <p className="mt-3 text-sm font-bold text-emerald-700">推薦資格已核對，本期享舊生整季優惠價。一般新生價為 {standardQuote.amountText}，優惠後為 {quote.amountText}。</p>
            ) : (
              <p className="mt-3 text-sm font-semibold text-apple-gray-600">尚未套用舊生推薦優惠，依一般新生價格 {formatTwd(standardQuote.amount)} 計算。示例班為 {billingConfig.sessionDates.length} 堂，新生整季價 {formatTwd(billingConfig.newFullPrice)}，舊生整季價 {formatTwd(billingConfig.returningFullPrice)}。</p>
            )}
            {answer.channel === 'returning_student_referral' && referrerEmail && !referrerVerified ? (
              <p className="mt-2 text-sm font-semibold text-apple-gray-600">預覽只把示例信箱 {SAMPLE_RETURNING_EMAIL} 視為核對通過，其他信箱不會連線查詢真實名單。</p>
            ) : null}
          </section>

          <p className="text-center text-xs text-apple-gray-400">此預覽不會送出報名，也不會寫入共用資料庫。</p>
        </div>
      </section>
    </main>
  )
}
