'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import StudentClassHome from '@/components/StudentClassHome'
import CoachStudentHandoff from '@/components/coach/CoachStudentHandoff'
import { paymentOrderStatusLabels } from '@/lib/payment'
import { STUDENT_GPS_CHECKIN_ENABLED } from '@/lib/class-session-features'
import type { StudentAccessState } from '@/lib/supabase'

export function StudentAccessLoading() {
  return <div className="flex min-h-screen items-center justify-center pt-24 text-sm font-bold text-apple-gray-500">正在確認學員資格</div>
}

export function StudentCoachHandoffScreen({ name }: { name: string }) {
  return <CoachStudentHandoff name={name} />
}

export function StudentLoginScreen() {
    return (
      <div className="min-h-screen bg-gradient-to-b from-white via-apple-gray-50 to-white pt-24">
        <section className="px-4 py-12 sm:px-6 lg:px-8">
          <div className="container mx-auto max-w-4xl">
            <div className="apple-card overflow-hidden p-0">
              <div className="grid gap-0 md:grid-cols-[1fr_0.85fr]">
                <div className="p-8 md:p-10">
                  <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-apple-blue">
                    學員看板
                  </p>
                  <h1 className="text-3xl font-black leading-tight text-apple-gray-900 md:text-5xl">
                    已報名學員請登入後查看課表並提交訓練回饋
                  </h1>
                  <p className="mt-5 text-base leading-8 text-apple-gray-600">
                    訓練課表、訓練資料、目標賽事和個人資料都會綁定到你的報名信箱。登入後，教練同步的課表和你提交的訓練回饋才會正確儲存。
                  </p>
                  <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <Link href="/?auth=login" className="apple-button-primary inline-flex items-center justify-center gap-2 px-6 py-3">
                      登入學員帳號
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link href="/courses" className="apple-button-outline inline-flex items-center justify-center gap-2 px-6 py-3">
                      查看課程
                    </Link>
                  </div>
                </div>
                <div className="bg-apple-gray-950 p-8 text-white md:p-10">
                  <h2 className="text-xl font-black">登入後開放</h2>
                  <div className="mt-6 space-y-4">
                    {[
                      ['本週課表', '查看教練同步的訓練安排和當日重點。'],
                      ['訓練回饋', '提交里程、配速、RPE、疲勞和身體感受。'],
                      ['目標與資料', '維護比賽目標、聯絡方式和訓練溝通資料。'],
                    ].map(([title, description]) => (
                      <div key={title} className="rounded-2xl bg-white/10 p-4">
                        <h3 className="font-bold">{title}</h3>
                        <p className="mt-2 text-sm leading-6 text-white/70">{description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    )

}

export function StudentEnrollmentWaitScreen({ studentAccessState }: { studentAccessState: StudentAccessState }) {
    const waitingText = studentAccessState === 'not_enrolled'
      ? '目前沒有有效的開課中或招生中季度報名，請先選擇課程。'
      : studentAccessState === 'rejected'
      ? '你的匯款資料需要補充或重新核對，請聯絡好運跑班協助處理。'
      : studentAccessState === 'pending_transfer'
        ? '請完成匯款並回報後五碼；財務確認入帳後將自動開通課表。'
        : '你的匯款資料已回報，正在等待財務人工核對；確認入帳後將自動開通課表。'
    const accessStatusLabel = studentAccessState === 'not_enrolled'
      ? '尚無正式課程資格'
      : studentAccessState === 'pending_review'
      ? paymentOrderStatusLabels['zh-TW'].pending_review
      : studentAccessState === 'pending_transfer'
        ? paymentOrderStatusLabels['zh-TW'].pending_transfer
        : paymentOrderStatusLabels['zh-TW'].rejected
    return (
      <div className="min-h-screen bg-gradient-to-b from-white via-apple-gray-50 to-white pt-24">
        <section className="px-4 py-12 sm:px-6 lg:px-8">
            <div className="container mx-auto max-w-4xl">
            <StudentClassHome />
            <div className="apple-card p-8 md:p-10">
              <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-apple-blue">
                報名審核
              </p>
              <h1 className="text-3xl font-black leading-tight text-apple-gray-900 md:text-5xl">
                課表等待開通
              </h1>
              <p className="mt-5 text-lg leading-8 text-apple-gray-600">
                {waitingText}
                {studentAccessState !== 'not_enrolled' && (STUDENT_GPS_CHECKIN_ENABLED ? ' 有效報名即可簽到、請假及由教練點名，不必等待財務核帳。' : ' 有效報名即可請假及由教練點名，不必等待財務核帳。')}
              </p>
              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {[
                  ['目前狀態', accessStatusLabel],
                  ['課表訪問', '確認後開通'],
                  ['訓練回饋', '確認後可提交'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-apple-gray-100 p-4">
                    <p className="text-xs font-semibold text-apple-gray-500">{label}</p>
                    <p className="mt-2 font-bold text-apple-gray-900">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {studentAccessState !== 'not_enrolled' && <Link href="/profile#attendance-overview" className="apple-button-primary px-6 py-3">簽到與出席紀錄</Link>}
                <Link href="/payment" className="apple-button-primary inline-flex items-center justify-center gap-2 px-6 py-3">
                  查看匯款狀態
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="https://www.instagram.com/nurture.running.team/"
                  target="_blank"
                  rel="noreferrer"
                  className="apple-button-outline inline-flex items-center justify-center gap-2 px-6 py-3"
                >
                  聯絡好運跑班
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    )

}
