'use client'

import Link from 'next/link'
import { registrationQuestionAnswer, registrationQuestionVersion } from '@/lib/course-registration-question'
import { useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  UserRound,
  UsersRound,
  WalletCards,
} from 'lucide-react'
import type { Course } from '@/lib/goodluck-data'
import { displayCourseLocation, displayCourseTime } from '@/lib/course-sort'
import type { LegacyStudentStatus, MyCourseEnrollment } from '@/lib/course-registration'
import type { CoursePricingOptions, CourseRegistrationQuote } from '@/lib/course-pricing'
import ProtectedCoursePaymentInfo from '@/components/ProtectedCoursePaymentInfo'
import TransferNoteWarning from '@/components/TransferNoteWarning'
import {
  coursePolicyRules,
  normalizeRegistrationStudentName,
  invoiceDeliveryOptions,
  type DirectCourseRegistration,
} from '@/lib/course-registration-form'
import { supabase } from '@/lib/supabase'
import { useLanguage } from '@/app/language-context'
import { useSiteContent } from '@/app/site-content-provider'
import RegistrationChannelQuestion from '@/components/registration/RegistrationChannelQuestion'
import {
  isRegistrationChannelId,
  referrerEmailFromChannel,
  registrationChannelCoachOptions,
  validateNewStudentRegistrationChannel,
  type RegistrationChannelAnswer,
} from '@/lib/registration-channel'
import type { Language } from '@/lib/dictionary'
import {
  COURSE_TERMS_VERSION,
  INVOICE_NOTICE_VERSION,
  PRIVACY_POLICY_VERSION,
  REFUND_POLICY_VERSION,
} from '@/lib/legal-content'

type DirectCourseRegistrationFormProps = {
  course: Course
  seasonCode?: string
  userEmail: string
  legacyStudent: LegacyStudentStatus
  pricingOptions: CoursePricingOptions
  onSubmitted: (enrollment: MyCourseEnrollment) => void
}

type RegistrationResponse = {
  enrollment?: MyCourseEnrollment
  pricingQuote?: CourseRegistrationQuote
  quoteToken?: string
  error?: string
}

const steps = ['課程確認', '規範同意', '報名資料', '匯款與發票'] as const

const initialForm: DirectCourseRegistration = {
  studentType: 'new',
  studentName: '',
  phone: '',
  lineId: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  referrer: '',
  registrationChannel: '',
  registrationChannelCoachKey: '',
  registrationChannelCoachName: '',
  recentChallenge: '',
  recentGoal: '',
  injuryHistory: '',
  runningStatus: '',
  billingStartSessionDate: '',
  priorAttendanceClaimed: false,
  quoteToken: '',
  transferLastFive: '',
  invoiceDelivery: '',
  invoiceDetail: '',
  notes: '',
  taxInvoiceInfo: '',
  coachSubstituteConsent: false,
  rulesConsent: false,
  finalConsent: false,
}

function formatSessionDate(date: string, language: Language) {
  return new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Taipei',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(`${date}T12:00:00+08:00`))
}

function channelAnswerFromForm(form: DirectCourseRegistration): RegistrationChannelAnswer {
  return {
    channel: isRegistrationChannelId(form.registrationChannel) ? form.registrationChannel : '',
    coachKey: form.registrationChannelCoachKey ?? '',
    coachName: form.registrationChannelCoachName ?? '',
    referrerEmail: form.referrer,
  }
}

function formatQuoteExpiry(date: string, language: Language) {
  return new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Taipei',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

function PricingQuoteSummary({ quote }: { quote: CourseRegistrationQuote }) {
  const { language } = useLanguage()
  return (
    <div>
      <p className="text-3xl font-black text-apple-gray-950">{quote.amountText}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
        <span className="rounded-full bg-apple-gray-100 px-3 py-1.5 text-apple-gray-700">{quote.studentType === 'returning' ? '舊生' : '新生'}</span>
        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-blue-800">{quote.enrollmentTiming === 'regular' ? '本期完整報名' : '插班報名'}</span>
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">{language === 'en' ? `From session ${quote.billingStartSessionNumber} · ${quote.chargedSessionCount} sessions` : `第 ${quote.billingStartSessionNumber} 堂起，共 ${quote.chargedSessionCount} 堂`}</span>
      </div>
      <p className="mt-4 text-sm font-semibold leading-6 text-apple-gray-700">
        {language === 'en' ? <>Billing starts on {formatSessionDate(quote.billingStartSessionDate, language)}. {quote.enrollmentTiming === 'regular' ? `${quote.totalSessionCount} sessions at the full-season price.` : `${quote.chargedSessionCount} remaining sessions at NT$${quote.unitRate ?? ''} each.`}</> : <>自 {formatSessionDate(quote.billingStartSessionDate, language)} 起計費；
        {quote.enrollmentTiming === 'regular'
          ? `本期共 ${quote.totalSessionCount} 堂，採整季價格。`
          : `剩餘 ${quote.chargedSessionCount} 堂 × 每堂 ${quote.unitRate ? `NT$${quote.unitRate}` : ''}。`}</>}
      </p>
      {quote.priorAttendanceClaimed ? <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-900">你已申報最近一堂有到課並補繳費用；教練完成該堂點名後，系統會自動核對到課紀錄。</p> : null}
      {quote.referrerStatus === 'verified' ? <p className="mt-2 text-sm font-bold text-emerald-700">{language === 'en' ? (quote.enrollmentTiming === 'regular' ? 'Referral verified. The returning-student full-season price applies.' : `Referral verified. The rate is NT$${quote.unitRate} per session.`) : (quote.enrollmentTiming === 'regular' ? '推薦資格已核對，本期享舊生整季優惠價。' : `推薦資格已核對，插班費率為每堂 NT$${quote.unitRate}。`)}</p> : null}
      {quote.referrerStatus === 'not_verified' ? <p className="mt-2 text-sm font-semibold text-apple-gray-600">{language === 'en' ? 'Referral could not be verified. The standard new-student price applies.' : '目前無法核對推薦資格，依一般新生價格計算。'}</p> : null}
      <p className="mt-3 text-xs leading-5 text-apple-gray-500">此金額保留至 {formatQuoteExpiry(quote.lockedUntil, language)}。選定的起始課次是本期計費承諾；之後若該堂請假，不會自動順延計費日期。</p>
    </div>
  )
}

function FieldLabel({ children, optional = false }: { children: React.ReactNode; optional?: boolean }) {
  return (
    <span className="mb-2 block text-sm font-black text-apple-gray-800">
      {children}
      {optional ? <span className="ml-2 text-xs font-medium text-apple-gray-400">選填</span> : <span className="ml-1 text-red-500">*</span>}
    </span>
  )
}

export default function DirectCourseRegistrationForm({ course, seasonCode = '', userEmail, legacyStudent, pricingOptions, onSubmitted }: DirectCourseRegistrationFormProps) {
  const { language } = useLanguage()
  const { coachProfiles } = useSiteContent()
  const channelCoaches = useMemo(
    () => registrationChannelCoachOptions(Object.values(coachProfiles)),
    [coachProfiles],
  )
  const [step, setStep] = useState(0)
  const courseDisplayName = course.name
  const [form, setForm] = useState<DirectCourseRegistration>(() => ({
    ...initialForm,
    studentType: legacyStudent.matched ? 'returning' : 'new',
    studentName: normalizeRegistrationStudentName(legacyStudent.name),
    billingStartSessionDate: pricingOptions.automaticStartSessionDate ?? '',
  }))
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isQuoting, setIsQuoting] = useState(false)
  const [pricingQuote, setPricingQuote] = useState<CourseRegistrationQuote | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const quoteRequestRef = useRef(0)

  const coaches = useMemo(() => course.coaches ?? (course.coach ? [course.coach] : []), [course])
  const progress = ((step + 1) / steps.length) * 100

  function update<K extends keyof DirectCourseRegistration>(key: K, value: DirectCourseRegistration[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function showError(message: string) {
    setError(message)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function validateStep(currentStep: number) {
    if (currentStep === 1 && (!form.coachSubstituteConsent || !form.rulesConsent)) {
      showError('請完成兩項課程規範同意後再繼續。')
      return false
    }

    if (currentStep === 2) {
      if (pricingOptions.selectionRequired && !form.billingStartSessionDate) {
        showError('請選擇本期計費起始課次。')
        return false
      }
      if (!form.studentName || !form.emergencyContactName || !form.emergencyContactPhone) {
        showError('請填寫學員姓名與緊急聯絡人資料。')
        return false
      }
      if (!form.phone.trim()) {
        showError('請填寫聯絡電話。')
        return false
      }
      if (form.studentType === 'new' && (!form.lineId || !form.recentChallenge || !form.recentGoal || !form.injuryHistory || !form.runningStatus)) {
        showError('請完成所有新生必填資料。沒有成績或傷病時可填寫「無」。')
        return false
      }
      if (form.studentType === 'new') {
        try {
          validateNewStudentRegistrationChannel(channelAnswerFromForm(form), channelCoaches)
        } catch (cause) {
          showError(cause instanceof Error ? cause.message : '請選擇報名渠道。')
          return false
        }
      }
    }

    if (currentStep === 3) {
      if (!pricingQuote || !form.quoteToken || !/^\d{5}$/.test(form.transferLastFive)) {
        showError('請確認系統計算的費用，並填寫匯款帳號後五碼。')
        return false
      }
      if (!form.invoiceDelivery || !form.invoiceDetail || !form.finalConsent) {
        showError('請完成電子發票資料並確認參與本期訓練營。')
        return false
      }
    }

    setError('')
    return true
  }

  async function loadPricingQuote(overrides?: {
    billingStartSessionDate?: string
    priorAttendanceClaimed?: boolean
    referrer?: string
  }) {
    const requestId = ++quoteRequestRef.current
    setIsQuoting(true)
    setError('')
    try {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      if (!session?.access_token) throw new Error('登入狀態已失效，請重新登入後再繼續。')
      const response = await fetch('/api/course-enrollments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'course_pricing_quote',
          courseSlug: course.slug,
          season: seasonCode,
          referrer: overrides?.referrer ?? referrerEmailFromChannel(channelAnswerFromForm(form)),
          registrationChannel: form.studentType === 'new' ? form.registrationChannel : '',
          billingStartSessionDate: overrides?.billingStartSessionDate ?? form.billingStartSessionDate,
          priorAttendanceClaimed: overrides?.priorAttendanceClaimed ?? form.priorAttendanceClaimed,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as RegistrationResponse
      if (!response.ok || !payload.pricingQuote || !payload.quoteToken) {
        throw new Error(payload.error || '課程費用計算失敗。')
      }
      if (requestId !== quoteRequestRef.current) return false
      setPricingQuote(payload.pricingQuote)
      update('quoteToken', payload.quoteToken)
      return true
    } catch (quoteError) {
      if (requestId === quoteRequestRef.current) {
        showError(quoteError instanceof Error ? quoteError.message : '課程費用計算失敗。')
      }
      return false
    } finally {
      if (requestId === quoteRequestRef.current) setIsQuoting(false)
    }
  }

  async function selectBillingStartSession(date: string, priorAttendanceClaimed: boolean) {
    setForm((current) => ({
      ...current,
      billingStartSessionDate: date,
      priorAttendanceClaimed,
      quoteToken: '',
    }))
    setPricingQuote(null)
    await loadPricingQuote({ billingStartSessionDate: date, priorAttendanceClaimed })
  }

  async function nextStep() {
    if (!validateStep(step)) return
    if (step === 2 && !(await loadPricingQuote())) return
    setStep((current) => Math.min(current + 1, steps.length - 1))
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function previousStep() {
    setError('')
    setStep((current) => Math.max(0, current - 1))
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function submitRegistration() {
    if (!form.phone.trim()) {
      showError('請填寫聯絡電話。')
      return
    }
    if (!validateStep(3)) return
    try { registrationQuestionAnswer(course.registrationQuestion, form.registrationAnswer, registrationQuestionVersion(course.registrationQuestion)) }
    catch (cause) { showError(cause instanceof Error ? cause.message : String(cause)); return }
    setIsSubmitting(true)
    setError('')

    try {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      if (!session?.access_token) throw new Error('登入狀態已失效，請重新登入後再送出。')

      const response = await fetch('/api/course-enrollments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'direct_site_registration',
          courseSlug: course.slug,
          season: seasonCode,
          registration: { ...form, registrationQuestionVersion: registrationQuestionVersion(course.registrationQuestion) },
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as RegistrationResponse
      if (!response.ok || !payload.enrollment) throw new Error(payload.error || '報名資料送出失敗。')

      onSubmitted(payload.enrollment)
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (submitError) {
      showError(submitError instanceof Error ? submitError.message : '報名資料送出失敗。')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div ref={topRef} className="scroll-mt-28">
      <div className="border-b border-black/10 px-5 py-5 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-apple-blue">網站報名表</p>
            <h2 className="mt-1 text-xl font-black text-apple-gray-950">{steps[step]}</h2>
          </div>
          <span className="text-sm font-black text-apple-gray-500">{step + 1} / {steps.length}</span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-apple-gray-100">
          <div className="h-full rounded-full bg-apple-blue transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[11px] font-bold text-apple-gray-400">
          {steps.map((label, index) => <span key={label} className={index === step ? 'text-apple-blue' : ''}>{label}</span>)}
        </div>
      </div>

      <div className="px-5 py-6 sm:px-8 sm:py-8">
        {error ? <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold leading-6 text-red-700">{error}</div> : null}

        {step === 0 ? (
          <div>
            <div className="rounded-lg border border-black/10 bg-apple-gray-50 p-5">
              <p className="text-xs font-bold text-apple-gray-500">本次報名課程</p>
              <h3 className="mt-2 text-xl font-black leading-7 text-apple-gray-950">{courseDisplayName}</h3>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-apple-gray-500">日期</dt><dd className="mt-1 font-bold">{course.period}</dd></div>
                <div><dt className="text-apple-gray-500">地點</dt><dd className="mt-1 font-bold">{displayCourseLocation(course.location)}{course.meetingPoint ? ` · ${course.meetingPoint}` : ''}</dd></div>
                <div><dt className="text-apple-gray-500">上課日</dt><dd className="mt-1 font-bold">{course.weekday}</dd></div>
                <div><dt className="text-apple-gray-500">上課時間</dt><dd className="mt-1 font-bold">{displayCourseTime(course.classTime ?? course.time ?? '')}</dd></div>
                <div><dt className="text-apple-gray-500">訓練重點</dt><dd className="mt-1 font-bold">{course.focus}</dd></div>
                <div><dt className="text-apple-gray-500">費用說明</dt><dd className="mt-1 font-bold">系統依學員身分與本期計費起始課次自動核算</dd></div>
              </dl>
              <div className="mt-4 border-t border-black/10 pt-4">
                <p className="text-xs font-bold text-apple-gray-500">適合對象</p>
                <p className="mt-1 text-sm font-semibold leading-6 text-apple-gray-800">{course.targetAudience}</p>
              </div>
            </div>

            <div className="mt-7">
              <div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-apple-blue" /><h3 className="font-black">本課程教練</h3></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {coaches.map((coach) => (
                  <div key={coach.name} className="min-w-0 rounded-lg border border-black/10 bg-apple-gray-50 p-4">
                    <p className="font-black text-apple-gray-950">{coach.name}</p>
                    <p className="mt-2 text-xs font-bold text-apple-gray-400">負責班級</p>
                    <p className="mt-1 text-sm font-semibold leading-6 text-apple-gray-700">{course.name}</p>
                  </div>
                ))}
              </div>
            </div>

          </div>
        ) : null}

        {step === 1 ? (
          <div>
            <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-apple-blue" /><div><h3 className="text-lg font-black">學員權益及課程規範</h3><p className="mt-1 text-sm leading-6 text-apple-gray-500">請務必仔細閱讀，以免影響權益。</p></div></div>
            <div className="mt-5 max-h-[420px] space-y-4 overflow-y-auto rounded-lg border border-black/10 bg-apple-gray-50 p-4 pr-3 text-sm leading-6 text-apple-gray-700 sm:p-5">
              {coursePolicyRules.map((rule, index) => (
                <p key={rule} className="whitespace-pre-line"><span className="mr-2 font-black text-apple-gray-950">（{index + 1}）</span>{rule}</p>
              ))}
            </div>

            <div className="mt-6 space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-black/10 p-4">
                <input type="checkbox" checked={form.coachSubstituteConsent} onChange={(event) => update('coachSubstituteConsent', event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-black" />
                <span className="text-sm font-bold leading-6">我了解教練若因家庭、比賽或活動因素請假，將提前告知，並視實際情況安排代課或完成課程執行。</span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-black/10 p-4">
                <input type="checkbox" checked={form.rulesConsent} onChange={(event) => update('rulesConsent', event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-black" />
                <span className="text-sm font-bold leading-6">本人已詳細閱讀上述說明，同意課程規範及學員權益，並以網路同意確認代替紙本。</span>
              </label>
              <div className="rounded-lg border border-black/10 bg-apple-gray-50 p-4 text-sm leading-6 text-apple-gray-600">
                <p>
                  送出即表示同意
                  <Link href="/terms" target="_blank" className="mx-1 font-black text-apple-gray-950 underline underline-offset-4">課程服務條款</Link>、
                  <Link href="/refund-policy" target="_blank" className="mx-1 font-black text-apple-gray-950 underline underline-offset-4">取消與退費政策</Link>、
                  <Link href="/privacy" target="_blank" className="mx-1 font-black text-apple-gray-950 underline underline-offset-4">隱私權政策</Link>
                  與
                  <Link href="/invoice" target="_blank" className="mx-1 font-black text-apple-gray-950 underline underline-offset-4">電子發票說明</Link>。
                </p>
                <p className="mt-2 text-xs font-semibold text-apple-gray-400">
                  條款 {COURSE_TERMS_VERSION} · 退費 {REFUND_POLICY_VERSION} · 隱私 {PRIVACY_POLICY_VERSION} · 發票 {INVOICE_NOTICE_VERSION}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div>
            <div className="flex items-center gap-2"><UserRound className="h-5 w-5 text-apple-blue" /><h3 className="text-lg font-black">學員身份</h3></div>
            <div className={`mt-4 rounded-lg border p-4 ${legacyStudent.matched ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-blue-200 bg-blue-50 text-blue-900'}`}>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-black">{legacyStudent.matched ? '已辨識為好運舊生' : '本次將以新生身份報名'}</p>
                  <p className="mt-1 text-sm leading-6 opacity-80">系統依登入信箱 {userEmail} 自動核對，身份與對應價格無需手動選擇。</p>
                </div>
              </div>
            </div>

            <section className="mt-6 rounded-lg border border-black/10 bg-white p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-apple-blue" />
                <div>
                  <h3 className="font-black text-apple-gray-950">本期計費起始課次</h3>
                  <p className="mt-1 text-sm leading-6 text-apple-gray-600">
                    {pricingOptions.selectionRequired
                      ? '課程已開始，請依你實際要開始上課的課次選擇。當日課程會計入堂數。'
                      : '本班尚未開始或今天是第一堂，系統會自動從第一堂課開始計費。'}
                  </p>
                </div>
              </div>

              {pricingOptions.selectionRequired ? (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {pricingOptions.availableStartSessions.map((option) => {
                    const selected = form.billingStartSessionDate === option.date && !form.priorAttendanceClaimed
                    return (
                      <button
                        key={option.date}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectBillingStartSession(option.date, false)}
                        className={`min-h-20 rounded-lg border p-3 text-left transition ${selected ? 'border-blue-500 bg-blue-50 text-blue-950' : 'border-black/10 bg-white text-apple-gray-800 hover:bg-apple-gray-50'}`}
                      >
                        <span className="block text-sm font-black">第 {option.sessionNumber} 堂 · {formatSessionDate(option.date, language)}</span>
                        <span className="mt-1 block text-xs font-semibold opacity-70">從本堂起計 {option.remainingSessionCount} 堂</span>
                      </button>
                    )
                  })}
                  {pricingOptions.priorAttendanceSession ? (
                    <button
                      type="button"
                      aria-pressed={form.priorAttendanceClaimed}
                      onClick={() => selectBillingStartSession(pricingOptions.priorAttendanceSession!.date, true)}
                      className={`min-h-20 rounded-lg border p-3 text-left transition sm:col-span-2 ${form.priorAttendanceClaimed ? 'border-amber-500 bg-amber-50 text-amber-950' : 'border-amber-200 bg-white text-amber-950 hover:bg-amber-50'}`}
                    >
                      <span className="block text-sm font-black">我已參加最近一堂，現在補繳</span>
                      <span className="mt-1 block text-xs font-semibold leading-5 opacity-75">第 {pricingOptions.priorAttendanceSession.sessionNumber} 堂 · {formatSessionDate(pricingOptions.priorAttendanceSession.date, language)}；教練點名後由系統自動核對。</span>
                    </button>
                  ) : null}
                </div>
              ) : pricingOptions.automaticStartSessionDate ? (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950">
                  <p className="text-sm font-black">第 1 堂 · {formatSessionDate(pricingOptions.automaticStartSessionDate, language)}</p>
                  <p className="mt-1 text-xs font-semibold opacity-75">採本期完整課程價格。</p>
                </div>
              ) : null}

              {isQuoting ? (
                <div className="mt-4 flex items-center gap-2 border-t border-black/10 pt-4 text-sm font-bold text-apple-gray-600"><Loader2 className="h-4 w-4 animate-spin" />正在計算本次費用</div>
              ) : pricingQuote ? (
                <div className="mt-4 border-t border-black/10 pt-4"><PricingQuoteSummary quote={pricingQuote} /></div>
              ) : null}
            </section>

            <p className="mt-5 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-800">資料僅供好運跑班進行課程聯絡、匯款核對與安全照護使用。</p>

            <div className="mt-6 space-y-5">
              <label className="block"><FieldLabel>學員姓名</FieldLabel><input autoComplete="name" value={form.studentName} onChange={(event) => update('studentName', event.target.value)} className="apple-input min-h-12" /></label>
              <label className="block"><FieldLabel>聯絡電話</FieldLabel><input type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} className="apple-input min-h-12" /></label>

              {form.studentType === 'new' ? (
                <label className="block"><FieldLabel>LINE ID</FieldLabel><input autoCapitalize="none" value={form.lineId} onChange={(event) => update('lineId', event.target.value)} className="apple-input min-h-12" /><span className="mt-2 block text-xs leading-5 text-apple-gray-500">請留意陌生訊息，教練會將您加入 LINE 群組。</span></label>
              ) : null}

              <label className="block"><FieldLabel>緊急聯絡人姓名</FieldLabel><input autoComplete="off" value={form.emergencyContactName} onChange={(event) => update('emergencyContactName', event.target.value)} className="apple-input min-h-12" /></label>
              <label className="block"><FieldLabel>緊急聯絡人聯絡電話</FieldLabel><input type="tel" inputMode="tel" autoComplete="off" value={form.emergencyContactPhone} onChange={(event) => update('emergencyContactPhone', event.target.value)} className="apple-input min-h-12" /></label>

              {form.studentType === 'new' ? (
                <>
                  <label className="block"><FieldLabel>近期挑戰</FieldLabel><textarea value={form.recentChallenge} onChange={(event) => update('recentChallenge', event.target.value)} className="apple-input min-h-24 resize-y" placeholder="半年內 5K、10K、半馬或全馬成績；沒有可填「無」" /></label>
                  <label className="block"><FieldLabel>近期目標</FieldLabel><textarea value={form.recentGoal} onChange={(event) => update('recentGoal', event.target.value)} className="apple-input min-h-24 resize-y" placeholder="目標賽事、距離或完賽時間" /></label>
                  <label className="block"><FieldLabel>過去到現在是否有病史或運動傷害？</FieldLabel><textarea value={form.injuryHistory} onChange={(event) => update('injuryHistory', event.target.value)} className="apple-input min-h-24 resize-y" placeholder="沒有請填「無」" /></label>
                  <label className="block"><FieldLabel>跑步近況</FieldLabel><textarea value={form.runningStatus} onChange={(event) => update('runningStatus', event.target.value)} className="apple-input min-h-24 resize-y" placeholder="簡單分享現在的跑步感覺" /></label>
                  <div onBlur={() => {
                    if (form.billingStartSessionDate) void loadPricingQuote({ referrer: referrerEmailFromChannel(channelAnswerFromForm(form)) })
                  }}>
                    <RegistrationChannelQuestion
                      answer={channelAnswerFromForm(form)}
                      coaches={channelCoaches}
                      onChange={(answer) => {
                        quoteRequestRef.current += 1
                        setForm((current) => ({
                          ...current,
                          registrationChannel: answer.channel,
                          registrationChannelCoachKey: answer.coachKey,
                          registrationChannelCoachName: answer.coachName,
                          referrer: referrerEmailFromChannel(answer),
                          quoteToken: '',
                        }))
                        setPricingQuote(null)
                        setIsQuoting(false)
                      }}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div>
            <div className="flex items-center gap-2"><WalletCards className="h-5 w-5 text-apple-blue" /><h3 className="text-lg font-black">匯款資訊</h3></div>
            <div className="mt-4 overflow-hidden rounded-lg border border-black/10 bg-[#f5f1eb] p-2">
              <ProtectedCoursePaymentInfo courseSlug={course.slug} seasonCode={seasonCode} quoteToken={form.quoteToken} />
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-black/10 bg-apple-gray-50 px-4 py-3 text-xs leading-5 text-apple-gray-600"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" />網站只記錄匯款帳號後五碼，不會要求信用卡號、網銀密碼或完整付款帳號。</div>

            <section className="mt-6 rounded-lg border border-black/10 bg-white p-5" aria-live="polite">
              <p className="text-xs font-bold text-apple-gray-500">系統核算匯款總金額</p>
              {isQuoting || !pricingQuote ? (
                <div className="mt-3 flex items-center gap-2 text-sm font-bold text-apple-gray-600"><Loader2 className="h-4 w-4 animate-spin" />正在核對身份、課次與價格</div>
              ) : <PricingQuoteSummary quote={pricingQuote} />}
            </section>

            <label className="mt-6 block"><FieldLabel>匯款後五碼</FieldLabel><input inputMode="numeric" maxLength={5} value={form.transferLastFive} onChange={(event) => update('transferLastFive', event.target.value.replace(/\D/g, '').slice(0, 5))} className="apple-input min-h-12 text-lg tracking-[0.25em]" placeholder="12345" /></label>
            <TransferNoteWarning />

            <div className="my-8 border-t border-black/10" />
            <div className="flex items-center gap-2"><ReceiptText className="h-5 w-5 text-apple-blue" /><h3 className="text-lg font-black">電子發票</h3></div>
            <fieldset className="mt-4">
              <legend><FieldLabel>電子發票開立方式</FieldLabel></legend>
              <div className="space-y-2">
                {invoiceDeliveryOptions.map((option) => (
                  <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm font-bold leading-6 ${form.invoiceDelivery === option ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-black/10'}`}>
                    <input type="radio" name="invoiceDelivery" checked={form.invoiceDelivery === option} onChange={() => {
                      update('invoiceDelivery', option)
                      if (option === '寄至本次的電子信箱或 Gmail 信箱') update('invoiceDetail', userEmail)
                      else if (form.invoiceDetail === userEmail) update('invoiceDetail', '')
                    }} className="mt-1 h-4 w-4 accent-blue-600" />{option}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="mt-5 block"><FieldLabel>載具條碼或電子信箱</FieldLabel><input autoCapitalize="characters" value={form.invoiceDetail} onChange={(event) => update('invoiceDetail', event.target.value)} className="apple-input min-h-12" placeholder="例如 /ABC1234 或 runner@example.com" /><span className="mt-2 block text-xs leading-5 text-apple-gray-500">手機條碼由「/」開頭，後接 7 碼英數字或符號，共 8 碼。</span></label>
            {course.registrationQuestion?.enabled ? <label className="mt-5 block"><FieldLabel optional={!course.registrationQuestion.required}>{course.registrationQuestion.title}</FieldLabel><select className="apple-input min-h-12" value={form.registrationAnswer ?? ''} onChange={event => update('registrationAnswer', event.target.value)}><option value="">請選擇</option>{course.registrationQuestion.options.map(option => <option key={option} value={option}>{option}</option>)}</select></label> : null}
            <label className="mt-5 block"><FieldLabel optional>備註</FieldLabel><textarea value={form.notes} onChange={(event) => update('notes', event.target.value)} className="apple-input min-h-24 resize-y" placeholder="想跟小編說什麼呢？請勿填寫完整匯款帳號或信用卡資料" /></label>
            <label className="mt-5 block"><FieldLabel optional>統一編號與發票抬頭</FieldLabel><input value={form.taxInvoiceInfo} onChange={(event) => update('taxInvoiceInfo', event.target.value)} className="apple-input min-h-12" placeholder="若無可留白" /></label>

            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <input type="checkbox" checked={form.finalConsent} onChange={(event) => update('finalConsent', event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" />
              <span className="text-sm font-black leading-6 text-emerald-900">{language === 'en' ? `I agree to join ${courseDisplayName} (${course.period}) and confirm that the information above is correct.` : <>我願意參與「{courseDisplayName}」（{course.period}），並確認以上資料正確。</>}</span>
            </label>
          </div>
        ) : null}

        <div className="mobile-registration-actions mt-8 flex gap-3 border-t border-black/10 pt-5">
          {step > 0 ? <button type="button" onClick={previousStep} className="apple-button-outline min-h-12 flex-1 gap-2"><ArrowLeft className="h-4 w-4" />上一步</button> : null}
          {step < steps.length - 1 ? (
            <button type="button" disabled={isQuoting} onClick={nextStep} className="apple-button-primary min-h-12 flex-1 gap-2 disabled:cursor-not-allowed disabled:opacity-50">下一步<ArrowRight className="h-4 w-4" /></button>
          ) : (
            <button type="button" disabled={isSubmitting || isQuoting || !pricingQuote} onClick={submitRegistration} className="apple-button-primary min-h-12 flex-1 gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              送出報名與匯款資料
            </button>
          )}
        </div>
        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-apple-gray-400"><LockKeyhole className="h-3.5 w-3.5" />資料經加密連線送出，僅供報名管理使用</div>
      </div>
    </div>
  )
}
