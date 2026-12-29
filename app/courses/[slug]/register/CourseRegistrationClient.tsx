'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, ShieldCheck, WalletCards } from 'lucide-react'
import { useAuth } from '@/app/providers'
import { useLanguage } from '@/app/language-context'
import type { Language } from '@/lib/dictionary'
import { useSiteContent } from '@/app/site-content-provider'
import ProtectedCoursePaymentInfo from '@/components/ProtectedCoursePaymentInfo'
import { COURSE_CAPACITY, type CourseAvailability, type LegacyStudentStatus, type MyCourseEnrollment } from '@/lib/course-registration'
import type { CoursePricingOptions } from '@/lib/course-pricing'
import { displayCourseLocation, displayCourseTime } from '@/lib/course-sort'
import { formatLateJoinPricing, formatPublicPricing, formatPublicSeats } from '@/lib/public-course-presentation'
import { coursePublicAuthPath, coursePublicPath } from '@/lib/public-course-slugs'
import { paymentOrderStatusDescriptions, paymentOrderStatusLabels } from '@/lib/payment'
import { supabase } from '@/lib/supabase'
import DirectCourseRegistrationForm from './DirectCourseRegistrationForm'
import MobileContextHeader from '@/components/MobileContextHeader'

type RegistrationPayload = {
  availability?: CourseAvailability
  pricingOptions?: CoursePricingOptions
  enrollment?: MyCourseEnrollment | null
  legacyStudent?: LegacyStudentStatus | null
  error?: string
}

const statusTone = {
  pending_transfer: 'border-amber-200 bg-amber-50 text-amber-800',
  pending_review: 'border-blue-200 bg-blue-50 text-blue-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rejected: 'border-red-200 bg-red-50 text-red-800',
} as const

function formatEnrollmentDate(date: string, language: Language) {
  if (!date) return ''
  return new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(`${date}T12:00:00+08:00`))
}

export default function CourseRegistrationClient({
  slug,
  seasonCode = '',
  initialAvailability = null,
  initialPricingOptions = null,
}: {
  slug: string
  seasonCode?: string
  initialAvailability?: CourseAvailability | null
  initialPricingOptions?: CoursePricingOptions | null
}) {
  const { language } = useLanguage()
  const { courses, lateJoinCourses, lateJoinSeason } = useSiteContent()
  const { user, isLoggedIn, isLoading: isAuthLoading } = useAuth()
  const course = useMemo(() => {
    if (seasonCode && lateJoinSeason?.code === seasonCode) {
      return lateJoinCourses.find((item) => item.slug === slug && item.seasonCode === seasonCode)
    }
    return courses.find((item) => item.slug === slug)
  }, [courses, lateJoinCourses, lateJoinSeason?.code, seasonCode, slug])
  const enrollmentSeason = course?.lateJoin ? course.seasonCode || seasonCode : ''
  const [availability, setAvailability] = useState<CourseAvailability | null>(initialAvailability)
  const [pricingOptions, setPricingOptions] = useState<CoursePricingOptions | null>(initialPricingOptions)
  const [enrollment, setEnrollment] = useState<MyCourseEnrollment | null>(null)
  const [legacyStudent, setLegacyStudent] = useState<LegacyStudentStatus>({ matched: false, name: '' })
  const [isLoading, setIsLoading] = useState(!initialPricingOptions)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [transferLastFive, setTransferLastFive] = useState('')
  const [notes, setNotes] = useState('')

  const loadRegistration = useCallback(async () => {
    if (!course) return
    setError('')

    try {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      const seasonQuery = enrollmentSeason ? `&season=${encodeURIComponent(enrollmentSeason)}` : ''
      const response = await fetch(`/api/course-enrollments?courseSlug=${encodeURIComponent(course.slug)}${seasonQuery}`, {
        cache: 'no-store',
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      })
      const payload = (await response.json().catch(() => ({}))) as RegistrationPayload
      if (!response.ok || !payload.availability || !payload.pricingOptions) throw new Error(payload.error || '讀取報名狀態失敗。')

      setAvailability(payload.availability)
      setPricingOptions(payload.pricingOptions)
      setEnrollment(payload.enrollment ?? null)
      setLegacyStudent(payload.legacyStudent ?? { matched: false, name: '' })
      if (payload.enrollment?.transferLastFive) setTransferLastFive(payload.enrollment.transferLastFive)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '讀取報名狀態失敗。')
    } finally {
      setIsLoading(false)
    }
  }, [course, enrollmentSeason])

  useEffect(() => {
    if (!course || isAuthLoading) return
    loadRegistration()
    const timer = window.setInterval(loadRegistration, 60_000)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') loadRegistration()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [course, isAuthLoading, loadRegistration, user?.email])

  async function submitTransfer() {
    if (!enrollment) return
    setError('')
    setSuccess('')
    setIsSubmitting(true)

    try {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      if (!session?.access_token) throw new Error('請先登入後再提交匯款資料。')

      const response = await fetch('/api/course-enrollments', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ leadId: enrollment.id, transferLastFive, notes }),
      })
      const payload = (await response.json().catch(() => ({}))) as RegistrationPayload
      if (!response.ok || !payload.enrollment) throw new Error(payload.error || '匯款資料提交失敗。')

      setEnrollment(payload.enrollment)
      setSuccess('匯款資料已送出，目前狀態為「已回報，待人工核對」；銀行流水與申報資料相符並經財務確認後，才會更新為「已確認入帳」。')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '匯款資料提交失敗。')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!course) {
    return (
      <div className="mobile-focused-main min-h-screen bg-apple-gray-50 px-4 pt-32">
        <MobileContextHeader backHref="/courses" backLabel="課程" title="課程報名" />
        <div className="mx-auto max-w-xl rounded-lg border border-black/10 bg-white p-8 text-center">
          <h1 className="text-2xl font-black">找不到這個課程</h1>
          <Link href="/courses" className="apple-button-primary mt-6">返回課程列表</Link>
        </div>
      </div>
    )
  }

  const capacity = availability?.capacity ?? COURSE_CAPACITY
  const remaining = availability?.remaining ?? capacity
  const isFull = availability?.full === true
  const canSubmitTransfer = enrollment?.status === 'pending_transfer'

  return (
    <div className="mobile-focused-main min-h-screen bg-apple-gray-50 pt-20">
      <MobileContextHeader backHref={coursePublicPath(course.slug, '', enrollmentSeason)} backLabel="課程" title={course.name + '報名'} />
      <header className="registration-native-header border-b border-black/10 bg-white px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Link href={coursePublicPath(course.slug, '', enrollmentSeason)} className="registration-back-link -ml-3 hidden min-h-11 items-center rounded-lg px-3 text-sm font-bold text-apple-blue transition-colors hover:bg-blue-50 active:bg-blue-100 md:inline-flex">返回課程詳情</Link>
          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-bold leading-6 text-apple-gray-500">{course.weekday} · {displayCourseTime(course.classTime)} · {displayCourseLocation(course.location)}{course.meetingPoint ? ` · ${course.meetingPoint}` : ''} · {course.period}</p>
              {course.lateJoin ? <p className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-950">第四季插班</p> : null}
              <h1 className="mt-2 text-2xl font-black text-apple-gray-950 sm:text-4xl">{course.name}報名</h1>
              <div className="mt-3 grid max-w-2xl gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <p className="font-semibold leading-6 text-apple-gray-600 sm:col-span-2"><span className="text-apple-gray-400">費用：</span>{course.publicPricing ? (course.lateJoin ? formatLateJoinPricing(course.publicPricing, language === 'en' ? 'en' : 'zh-TW') : formatPublicPricing(course.publicPricing, language === 'en' ? 'en' : 'zh-TW')) : (language === 'en' ? 'Sign in to see the exact fee.' : '登入後才會顯示你的實際費用。')}</p>
                {course.publicSeats ? <p className="font-semibold leading-6 text-apple-gray-600 sm:col-span-2">{formatPublicSeats(course.publicSeats, language === 'en' ? 'en' : 'zh-TW')}</p> : null}
                <p className="font-semibold leading-6 text-apple-gray-600"><span className="text-apple-gray-400">訓練重點：</span>{course.focus}</p>
                <p className="font-semibold leading-6 text-apple-gray-600 sm:col-span-2"><span className="text-apple-gray-400">適合對象：</span>{course.targetAudience}</p>
              </div>
            </div>
            <div className={`shrink-0 rounded-lg border px-4 py-3 ${isFull ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
              <p className="text-xs font-bold">本班名額 {capacity} 人</p>
              <p className="mt-1 text-lg font-black">{isLoading ? '讀取中' : `剩餘名額 ${remaining} 人`}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section className="overflow-hidden rounded-lg border border-black/10 bg-white">
          {isFull ? (
            <div className="py-10 text-center">
              <h2 className="text-xl font-black text-apple-gray-950">本班目前已額滿</h2>
              <p className="mt-2 text-sm text-apple-gray-600">如有釋出名額，這裡會自動恢復報名。</p>
            </div>
          ) : isAuthLoading || isLoading || !pricingOptions ? (
            <div className="flex min-h-[360px] items-center justify-center gap-2 text-sm font-bold text-apple-gray-500"><Loader2 className="h-5 w-5 animate-spin" />正在準備報名表</div>
          ) : !isLoggedIn ? (
            <div className="px-6 py-12 text-center sm:px-10">
              <ShieldCheck className="mx-auto h-10 w-10 text-apple-blue" />
              <h2 className="mt-5 text-2xl font-black">登入或註冊後才完成報名</h2>
              <p className="cjk-title mx-auto mt-3 max-w-lg text-sm leading-6 text-apple-gray-600">{language === 'en' ? 'Sign in to confirm your fee and fill in the registration form.' : '登入後即可確認你的實際費用並填寫報名資料。'}</p>
              <Link href={coursePublicAuthPath(course.slug, '/register', enrollmentSeason)} className="apple-button-primary mt-6 w-full sm:w-fit">登入或註冊後確認費用</Link>
            </div>
          ) : enrollment ? (
            <div className="px-6 py-10 sm:px-10 sm:py-12">
              <div className="text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h2 className="mt-5 text-2xl font-black">已收到你的報名資料</h2>
                <p className="mt-3 text-sm leading-6 text-apple-gray-600">目前狀態可在右側查看，管理員核對款項後會更新結果。</p>
              </div>
              <div className="mt-8 rounded-lg border border-blue-200 bg-blue-50 p-4 text-left sm:p-5">
                <p className="font-black text-blue-950">報名相關疑問</p>
                <p className="mt-1 text-sm leading-6 text-blue-800">報名相關疑問，可以直接私訊以下任一聯絡窗口。</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <a href="https://www.instagram.com/nurture.running.team/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white px-3 text-sm font-black text-blue-900">好運官方 IG<ExternalLink className="h-3.5 w-3.5" /></a>
                  <a href="https://www.facebook.com/77Coach.tw/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white px-3 text-sm font-black text-blue-900">陳盛琦 Facebook<ExternalLink className="h-3.5 w-3.5" /></a>
                  <a href="https://www.instagram.com/chichi_moment/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white px-3 text-sm font-black text-blue-900">chichi_moment IG<ExternalLink className="h-3.5 w-3.5" /></a>
                </div>
              </div>
            </div>
          ) : (
            <DirectCourseRegistrationForm
              key={`${user?.email ?? ''}:${legacyStudent.matched}:${legacyStudent.name}:${pricingOptions.today}`}
              course={course}
              seasonCode={enrollmentSeason}
              userEmail={user?.email ?? ''}
              legacyStudent={legacyStudent}
              pricingOptions={pricingOptions}
              onSubmitted={(submittedEnrollment) => {
                setEnrollment(submittedEnrollment)
                setSuccess('報名與匯款資料已送出，待財務比對銀行流水後更新結果。')
              }}
            />
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="rounded-lg border border-black/10 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-apple-blue" />
                <h2 className="font-black text-apple-gray-950">我的報名狀態</h2>
              </div>
              <button type="button" aria-label="更新報名狀態" title="更新報名狀態" onClick={loadRegistration} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-apple-gray-500 transition-colors hover:bg-apple-gray-100 hover:text-black active:bg-apple-gray-200">
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            {isAuthLoading || isLoading ? (
              <div className="mt-5 flex items-center gap-2 text-sm text-apple-gray-600"><Loader2 className="h-4 w-4 animate-spin" />正在同步狀態</div>
            ) : !isLoggedIn ? (
              <div className="mt-5">
                <p className="text-sm leading-6 text-apple-gray-600">請先登入；第一次使用可在登入視窗切換到註冊，再於網站內填寫報名與匯款資料。</p>
                <Link href={coursePublicAuthPath(course.slug, '/register', enrollmentSeason)} className="apple-button-outline mt-4 w-full">登入或註冊查看狀態</Link>
              </div>
            ) : !enrollment ? (
              <div className="mt-5">
                <p className="text-sm leading-6 text-apple-gray-600">尚未收到 {user?.email} 的報名資料，完成左側網站表單後會顯示在這裡。</p>
                <button type="button" onClick={loadRegistration} className="apple-button-outline mt-4 w-full gap-2"><RefreshCw className="h-4 w-4" />重新檢查狀態</button>
              </div>
            ) : (
              <div className="mt-5">
                <div className={`rounded-lg border px-4 py-3 text-sm font-bold ${statusTone[enrollment.status]}`}>
                  {paymentOrderStatusLabels['zh-TW'][enrollment.status]}
                  <p className="mt-1 text-xs font-semibold leading-5 opacity-80">{paymentOrderStatusDescriptions[enrollment.status]}</p>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <div><dt className="text-apple-gray-500">報名課程</dt><dd className="mt-1 font-bold text-apple-gray-900">{enrollment.courseName}</dd></div>
                  <div><dt className="text-apple-gray-500">應付金額</dt><dd className="mt-1 font-bold text-apple-gray-900">{enrollment.amountText || '依表單說明'}</dd></div>
                  {enrollment.billingStartSessionDate ? <div><dt className="text-apple-gray-500">本期計費起始</dt><dd className="mt-1 font-bold text-apple-gray-900">{formatEnrollmentDate(enrollment.billingStartSessionDate, language)}</dd></div> : null}
                  {enrollment.priorAttendanceClaimed ? <div><dt className="text-apple-gray-500">最近一堂到課申報</dt><dd className="mt-1 font-bold text-apple-gray-900">{enrollment.attendanceVerificationStatus === 'verified' ? '已確認到課' : enrollment.attendanceVerificationStatus === 'rejected' ? '未通過核對' : '待管理員核對'}</dd></div> : null}
                  {enrollment.reviewNote ? <div><dt className="text-apple-gray-500">核對說明</dt><dd className="mt-1 font-bold text-apple-gray-900">{enrollment.reviewNote}</dd></div> : null}
                </dl>
              </div>
            )}
          </section>

          {enrollment?.status === 'rejected' ? <section className="rounded-lg border border-amber-200 bg-amber-50 p-5"><h2 className="font-black">請補充報名資料</h2><p className="my-3 text-sm leading-6">查看財務說明並補交資料，會沿用這筆報名。</p><Link href={`/notifications?enrollment=${enrollment.id}`} className="apple-button-primary">查看說明並補充資料</Link></section> : null}
          {canSubmitTransfer ? (
            <section className="rounded-lg border border-black/10 bg-white p-5">
              <div className="flex items-center gap-2"><WalletCards className="h-5 w-5" /><h2 className="font-black">完成匯款後回報</h2></div>
              <p className="mt-2 text-sm leading-6 text-apple-gray-600">依下方收款資料完成匯款，再填寫匯款帳號後五碼。</p>
              <div className="mt-4 overflow-hidden rounded-lg border border-black/10 bg-[#f5f1eb] p-2">
                <ProtectedCoursePaymentInfo courseSlug={course.slug} seasonCode={enrollmentSeason} />
              </div>
              <label className="mt-4 block">
                <span className="mb-2 block text-xs font-bold text-apple-gray-500">匯款帳號後五碼</span>
                <input inputMode="numeric" maxLength={5} value={transferLastFive} onChange={(event) => setTransferLastFive(event.target.value.replace(/\D/g, '').slice(0, 5))} className="apple-input" placeholder="例如 12345" />
              </label>
              <label className="mt-3 block">
                <span className="mb-2 block text-xs font-bold text-apple-gray-500">備註（選填）</span>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="apple-input min-h-20 resize-y" placeholder="可填寫匯款時間；請勿輸入完整帳號或信用卡資料" />
              </label>
              <button type="button" disabled={isSubmitting || transferLastFive.length !== 5} onClick={submitTransfer} className="apple-button-primary mt-4 w-full gap-2 disabled:cursor-not-allowed disabled:opacity-40">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                送出匯款資料
              </button>
            </section>
          ) : null}

          {success ? <p role="status" aria-live="polite" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">{success}</p> : null}
          {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{error}</p> : null}
        </aside>
      </div>
    </div>
  )
}
