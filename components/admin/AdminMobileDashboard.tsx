'use client'

import { confirmAdminWorkspaceChange } from '@/lib/admin-unsaved-changes'

import AdminPaymentDisplay from '@/components/admin/AdminPaymentDisplay'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/app/language-context'
import Link from 'next/link'
import WeekdayLogo from '@/components/WeekdayLogo'
import NotificationBell from '@/components/NotificationBell'
import {
  ArrowLeft,
  Boxes,
  CalendarRange,
  Home,
  Landmark,
  LayoutDashboard,
  Menu,
  MessageCircleWarning,
  PanelsTopLeft,
  Search,
  UserCog,
  UsersRound,
  X,
} from 'lucide-react'
import AdminSeasonOverview from '@/components/admin/AdminSeasonOverview'
import AdminFeedback, { FeedbackOverview } from '@/components/admin/AdminFeedback'
import type { FeedbackSummary } from '@/lib/site-feedback'
import AdminBankReconciliation from '@/components/admin/AdminBankReconciliation'
import AdminCoachDuty from '@/components/admin/AdminCoachDuty'
import AdminCoachCreator from '@/components/admin/AdminCoachCreator'
import AdminAccountManager from '@/components/admin/AdminAccountManager'
import AdminStudentEditor from '@/components/admin/AdminStudentEditor'
import AdminContentManager from '@/components/admin/AdminContentManager'
import AdminEnrollmentAnalytics from '@/components/admin/AdminEnrollmentAnalytics'
import AdminProductWorkspace from '@/components/admin/AdminProductWorkspace'
import type {
  AdminDashboardPayload,
  AdminOrder,
  AdminStudent,
  PaymentAccount,
} from '@/app/admin/AdminDashboardClient'
import type { ProductEditState } from '@/lib/admin-products'
import { paymentOrderStatusLabels, type PaymentOrderStatus } from '@/lib/payment'
import './admin-mobile-dashboard.css'

type MobileView = 'overview' | 'reconciliation' | 'students' | 'coaches' | 'coachAccounts' | 'seasons' | 'products' | 'content' | 'paymentAccounts' | 'feedback' | 'accounts'
type StudentDetailTab = 'course' | 'payments' | 'feedback' | 'notes'
type StudentFilter = 'all' | 'plan' | 'coach' | 'payment'
type MobileAction = (id: string, action: Record<string, unknown>) => Promise<boolean>

type Props = {
  feedbackSummary: FeedbackSummary | null
  data: AdminDashboardPayload
  listsReady: boolean
  runAction: MobileAction
  updatingId: string
  actionMessage: string
  actionError: string
  onTransferred: () => Promise<void>
  schemeToolbar?: React.ReactNode
}

const statusLabels = paymentOrderStatusLabels['zh-TW']

const titles: Record<MobileView, string> = {
  overview: '營運總覽',
  feedback: '問題回報',
  reconciliation: '銀行對帳',
  students: '學員管理',
  coaches: '出勤與代班',
  coachAccounts: '教練帳號',
  seasons: '季度管理',
  products: '商城商品',
  content: '內容中心',
  paymentAccounts: '收款帳戶',
  accounts: '帳號與權限',
}

function formatDate(value: string | null | undefined, language: string) {
  if (!value) return '暫無資料'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '暫無資料'
  return new Intl.DateTimeFormat(language, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function studentInitial(student: AdminStudent) {
  return student.name.trim().slice(0, 1) || student.email.trim().slice(0, 1).toUpperCase() || '?'
}

function studentOrders(student: AdminStudent, orders: AdminOrder[]) {
  const email = student.email.trim().toLowerCase()
  if (!email) return []
  return orders.filter((order) => order.email.trim().toLowerCase() === email)
}

function accountMask(account: PaymentAccount) {
  const number = account.account_number || ''
  if (number.length <= 4) return number
  return `${number.slice(0, 4)} ${'•'.repeat(Math.max(2, number.length - 8))} ${number.slice(-4)}`
}

export default function AdminMobileDashboard({ data, listsReady, feedbackSummary, runAction, updatingId, actionMessage, actionError, onTransferred, schemeToolbar }: Props) {
  const { language } = useLanguage()
  const dashboardRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<MobileView>('overview')
  const [moreOpen, setMoreOpen] = useState(false)
  const [studentQuery, setStudentQuery] = useState('')
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all')
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [studentTab, setStudentTab] = useState<StudentDetailTab>('course')
  const [bindOpen, setBindOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [accountForm, setAccountForm] = useState({
    label: '',
    accountName: '',
    bankName: '',
    bankCode: '',
    accountNumber: '',
    weight: '1',
  })
  const [mobileMessage, setMobileMessage] = useState('')
  const [mobileError, setMobileError] = useState('')
  const accountErrorRef = useRef<HTMLParagraphElement>(null)
  const [productEditState, setProductEditState] = useState<ProductEditState>({ dirty: false, busy: false })
  const [seasonSection, setSeasonSection] = useState<'students' | 'settings'>('students')
  const [coachRegisterKey, setCoachRegisterKey] = useState('')
  const [coachRegisterEmail, setCoachRegisterEmail] = useState('')
  const [coachStatusFilter, setCoachStatusFilter] = useState<'all' | 'enabled' | 'pending' | 'disabled'>('all')

  const selectedStudent = data.students.find((student) => student.id === selectedStudentId) ?? null
  const selectedStudentOrders = selectedStudent ? studentOrders(selectedStudent, data.orders) : []
  const availableCoachProfiles = useMemo(() => {
    const registeredKeys = new Set(data.coachAccounts.map((account) => account.coachKey))
    return data.coachPublicProfiles.filter((profile) => !registeredKeys.has(profile.coachKey))
  }, [data.coachAccounts, data.coachPublicProfiles])
  const filteredCoachAccounts = useMemo(() => {
    return data.coachAccounts.filter((account) => coachStatusFilter === 'all' || account.status === coachStatusFilter)
  }, [coachStatusFilter, data.coachAccounts])

  const filteredStudents = useMemo(() => {
    const query = studentQuery.trim().toLowerCase()
    return data.students.filter((student) => {
      if (studentFilter === 'plan' && student.planEnabled) return false
      if (studentFilter === 'coach' && student.bindings.length > 0) return false
      if (studentFilter === 'payment' && student.paymentStatus !== 'pending_review') return false
      if (!query) return true
      return [student.name, student.email, student.program, student.paymentCourse, student.paymentStatus, student.boundCoachNames]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    })
  }, [data.students, studentFilter, studentQuery])

  useEffect(() => {
    if (!moreOpen && !bindOpen && !accountOpen) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusableElements = () => Array.from(
      dashboardRef.current?.querySelectorAll<HTMLElement>(
        '.admin-mobile-sheet button:not([disabled]), .admin-mobile-sheet input:not([disabled]), .admin-mobile-sheet select:not([disabled]), .admin-mobile-sheet textarea:not([disabled]), .admin-mobile-sheet [href], .admin-mobile-sheet [tabindex]:not([tabindex="-1"])'
      ) ?? []
    )
    const closeSheets = () => {
      setMoreOpen(false)
      setBindOpen(false)
      setAccountOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeSheets()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = focusableElements()
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }

    document.body.classList.add('admin-mobile-sheet-open')
    const frame = window.requestAnimationFrame(() => focusableElements()[0]?.focus({ preventScroll: true }))
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.body.classList.remove('admin-mobile-sheet-open')
      document.removeEventListener('keydown', handleKeyDown)
      window.requestAnimationFrame(() => previousFocus?.focus({ preventScroll: true }))
    }
  }, [accountOpen, bindOpen, moreOpen])

  useEffect(() => {
    if (!mobileMessage && !mobileError) return
    if (accountOpen && mobileError) return
    const timer = window.setTimeout(() => {
      setMobileMessage('')
      setMobileError('')
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [accountOpen, mobileError, mobileMessage])

  useEffect(() => {
  }, [selectedStudentId])

  useEffect(() => {
    if (!accountOpen || !(actionError || mobileError)) return
    accountErrorRef.current?.focus({ preventScroll: true })
    accountErrorRef.current?.scrollIntoView({ block: 'nearest' })
  }, [accountOpen, actionError, mobileError])

  function navigate(nextView: MobileView) {
    if (nextView !== view && !confirmAdminWorkspaceChange()) return false
    if (view === 'products' && nextView !== 'products') {
      if (productEditState.busy) {
        setMobileError('商品正在儲存，完成後才能離開。')
        return false
      }
      if (productEditState.dirty && !window.confirm(language === 'en' ? 'This product has unsaved changes. Discard them and leave?' : '商品仍有未儲存變更，確定要放棄並離開嗎？')) return false
      setProductEditState({ dirty: false, busy: false })
    }
    setMoreOpen(false)
    setView(nextView)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    contentRef.current?.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    return true
  }

  function openStudent(student: AdminStudent) {
    setSelectedStudentId(student.id)
    setStudentTab('course')
    navigate('students')
  }

  async function mobileAction(id: string, action: Record<string, unknown>) {
    setMobileError('')
    setMobileMessage('')
    const success = await runAction(id, action)
    if (success) setMobileMessage('操作已完成。')
    else setMobileError('操作未完成，請查看錯誤提示後再試一次。')
    return success
  }

  async function registerCoachAccount() {
    if (!coachRegisterKey || !coachRegisterEmail.trim()) {
      setMobileError('請先選擇教練身份並填寫登入信箱。')
      return
    }
    const success = await mobileAction('register-coach-account', {
      action: 'register_coach_account',
      coachKey: coachRegisterKey,
      verificationEmail: coachRegisterEmail,
    })
    if (success) {
      setCoachRegisterKey('')
      setCoachRegisterEmail('')
    }
  }

  async function createPaymentAccount() {
    if (!accountForm.label.trim() || !accountForm.accountName.trim() || !accountForm.bankName.trim() || !accountForm.accountNumber.trim()) {
      setMobileError('請填寫通道名稱、戶名、銀行名稱與收款帳號。')
      return
    }
    const success = await mobileAction('create-payment-account', {
      action: 'create_payment_account',
      label: accountForm.label,
      accountName: accountForm.accountName,
      bankName: accountForm.bankName,
      bankCode: accountForm.bankCode,
      accountNumber: accountForm.accountNumber,
      weight: Number(accountForm.weight || 1),
    })
    if (!success) return
    setAccountOpen(false)
    setAccountForm({ label: '', accountName: '', bankName: '', bankCode: '', accountNumber: '', weight: '1' })
  }

  const currentTitle = selectedStudent && view === 'students' ? '學員詳情' : titles[view]
  const navActive = view === 'feedback' || view === 'coachAccounts' || view === 'seasons' || view === 'products' || view === 'content' || view === 'paymentAccounts' || view === 'accounts' ? 'more' : view

  return (
    <section ref={dashboardRef} className="admin-mobile-dashboard" aria-label="手機管理員後台">
      <header className="admin-mobile-topbar">
        <Link href="/" className="admin-mobile-brand" aria-label="好運跑班，返回首頁" onClick={(event) => {
          if (view === 'products' && (productEditState.busy || (productEditState.dirty && !window.confirm(language === 'en' ? 'This product has unsaved changes. Discard them and return home?' : '商品仍有未儲存變更，確定要放棄並返回首頁嗎？')))) event.preventDefault()
        }}>
          <span className="admin-mobile-brandmark"><WeekdayLogo brandName={data.siteContent.brand.brandName} /></span>
          <span className="admin-mobile-topcopy"><strong>{data.siteContent.brand.brandName}</strong><small>{currentTitle}</small></span>
        </Link>
        <div className="flex items-center gap-2"><NotificationBell mobile />
        <Link href="/" className="admin-mobile-iconbutton" aria-label="返回首頁" onClick={(event) => {
          if (view === 'products' && (productEditState.busy || (productEditState.dirty && !window.confirm(language === 'en' ? 'This product has unsaved changes. Discard them and return home?' : '商品仍有未儲存變更，確定要放棄並返回首頁嗎？')))) event.preventDefault()
        }}>
          <Home className="h-5 w-5" aria-hidden="true" />
        </Link></div>
      </header>

      <div ref={contentRef} className="admin-mobile-content">
        {schemeToolbar ? <div className="mb-3">{schemeToolbar}<p className="mt-2 text-sm leading-6 text-[#526a74]">手機清單與底部導覽維持原樣。三種方案主要改變電腦版面。</p></div> : null}
        <p className="admin-mobile-connection" role="status" data-error={Boolean(actionError)}>{actionError ? '同步異常，請查看提示' : '正式資料已連線'}</p>
        {view === 'overview' ? <><FeedbackOverview mobile summary={feedbackSummary} onOpen={()=>navigate('feedback')} /><AdminSeasonOverview data={data} /></> : null}
        {view === 'feedback' ? <section className="admin-mobile-screen"><div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={()=>navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div><AdminFeedback /></section> : null}

        {view === 'reconciliation' && !listsReady ? <section className="admin-mobile-screen"><p role="status" className="admin-mobile-boundary">正在讀取名單...</p></section> : null}
        {view === 'reconciliation' && listsReady ? (
          <section className="admin-mobile-screen admin-mobile-external">
            <div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div>
            <AdminBankReconciliation paymentAccounts={data.paymentAccounts} />
          </section>
        ) : null}

        {view === 'students' && !listsReady ? <section className="admin-mobile-screen"><p role="status" className="admin-mobile-boundary">正在讀取名單...</p></section> : null}
        {view === 'students' && listsReady && !selectedStudent ? (
          <section className="admin-mobile-screen">
            <div className="admin-mobile-eyeline"><span>學員管理</span><span>共 {data.students.length} 位</span></div>
            <h1 className="admin-mobile-page-title">快速找到學員</h1>
            <Link href="/coach/attendance" className="admin-mobile-button mb-3">全班點名管理</Link>
            <div className="admin-mobile-toolbar">
              <label className="admin-mobile-search"><Search aria-hidden="true" /><input aria-label="搜尋學員" value={studentQuery} onChange={(event) => setStudentQuery(event.target.value)} placeholder="姓名、信箱、教練或課程" /></label>
              <div className="admin-mobile-chiprow" role="tablist" aria-label="學員篩選">
                {([['all', '全部'], ['plan', '待開通課表'], ['coach', '未綁教練'], ['payment', '匯款待核對']] as const).map(([id, label]) => <button type="button" role="tab" aria-selected={studentFilter === id} key={id} className="admin-mobile-chip" data-active={studentFilter === id} onClick={() => setStudentFilter(id)}>{label}</button>)}
              </div>
            </div>
            <div className="admin-mobile-stack">
              {filteredStudents.map((student) => {
                const statusTone = student.paymentStatus === 'pending_review' ? 'wait' : student.planEnabled ? 'ok' : 'wait'
                return <article key={student.id} className="admin-mobile-card admin-mobile-student-card">
                  <div className="admin-mobile-cardtop"><div className="admin-mobile-identity"><span className="admin-mobile-avatar">{studentInitial(student)}</span><div><h3>{student.name}</h3><p>{student.email || '未提供信箱'}</p></div></div><span className="admin-mobile-status" data-tone={statusTone}>{student.paymentStatus === 'pending_review' ? '匯款待核對' : student.planEnabled ? '課表已開通' : '課表待處理'}</span></div>
                  <div className="admin-mobile-info"><div className="admin-mobile-info-line"><span>報名課程</span><strong>{student.program || student.paymentCourse || '尚無課程'}</strong></div><div className="admin-mobile-info-line"><span>綁定教練</span><strong>{student.boundCoachNames || '尚未綁定'}</strong></div><div className="admin-mobile-info-line"><span>付款狀態</span><strong>{statusLabels[student.paymentStatus as PaymentOrderStatus] || student.paymentStatus}</strong></div><div className="admin-mobile-info-line"><span>最近回饋</span><strong>{formatDate(student.lastFeedbackAt, language)}</strong></div></div>
                  <div className="admin-mobile-student-actions"><button type="button" className="admin-mobile-button" onClick={() => openStudent(student)}>查看資料</button><button type="button" className="admin-mobile-button" onClick={() => { setSelectedStudentId(student.id);  setBindOpen(true) }}>調整教練</button></div>
                </article>
              })}
              {!filteredStudents.length ? <p className="admin-mobile-boundary">沒有符合條件的學員。</p> : null}
            </div>
          </section>
        ) : null}

        {view === 'students' && listsReady && selectedStudent ? (
          <section className="admin-mobile-screen">
            <div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => { if (confirmAdminWorkspaceChange()) { setSelectedStudentId(''); navigate('students') } }}><ArrowLeft className="h-4 w-4" />返回學員列表</button><span className="admin-mobile-status" data-tone="ok">帳號資料</span></div>
            <article className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-detail-head"><span className="admin-mobile-detail-avatar">{studentInitial(selectedStudent)}</span><div><h2>{selectedStudent.name}</h2><p>{selectedStudent.email || '未提供信箱'}</p></div></div><div className="admin-mobile-info"><div className="admin-mobile-info-line"><span>加入時間</span><strong>{formatDate(selectedStudent.createdAt, language)}</strong></div><div className="admin-mobile-info-line"><span>課表權限</span><strong>{selectedStudent.planEnabled ? '已開通' : '尚未開通'}</strong></div></div></article>
            <div className="admin-mobile-tabs" role="tablist" aria-label="學員詳情頁籤">{([['course', '課程與權限'], ['payments', '付款紀錄'], ['feedback', '訓練回饋'], ['notes', '資料與備註']] as const).map(([id, label]) => <button type="button" role="tab" aria-selected={studentTab === id} key={id} className="admin-mobile-tab" data-active={studentTab === id} onClick={() => { if (id === studentTab || confirmAdminWorkspaceChange()) setStudentTab(id) }}>{label}</button>)}</div>
            <div className="admin-mobile-stack" style={{ marginTop: 10 }}>
              {studentTab === 'course' ? <>
                <article className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-sectionhead" style={{ marginTop: 0 }}><h2>目前課程</h2><span>{statusLabels[selectedStudent.paymentStatus as PaymentOrderStatus] || selectedStudent.paymentStatus}</span></div><div className="admin-mobile-detail-list"><div className="admin-mobile-detail-line"><span>報名課程</span><strong>{selectedStudent.program || selectedStudent.paymentCourse || '尚無課程'}</strong></div><div className="admin-mobile-detail-line"><span>綁定教練</span><strong>{selectedStudent.boundCoachNames || '尚未綁定'}</strong></div><div className="admin-mobile-detail-line"><span>最近回饋</span><strong>{formatDate(selectedStudent.lastFeedbackAt, language)}</strong></div></div></article>
                <article className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-sectionhead" style={{ marginTop: 0 }}><h2>教練與課表權限</h2><button type="button" className="admin-mobile-back" onClick={() => setBindOpen(true)}>調整教練</button></div><div className="admin-mobile-detail-list"><div className="admin-mobile-detail-line"><span>目前教練</span><strong>{selectedStudent.boundCoachNames || '尚未綁定'}</strong></div><div className="admin-mobile-detail-line"><span>課表權限</span><strong>{selectedStudent.planEnabled ? '已開通（由現有付款／課表資料判定）' : '尚未開通'}</strong></div></div><div className="admin-mobile-boundary">課表資格依實際入帳與報名狀態判定；請至季度管理或銀行對帳調整。</div></article>
              </> : null}
              {studentTab === 'payments' ? <article className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-sectionhead" style={{ marginTop: 0 }}><h2>付款紀錄</h2><span>{selectedStudentOrders.length} 筆</span></div>{selectedStudentOrders.length ? <div className="admin-mobile-detail-list">{selectedStudentOrders.slice(0, 8).map((order) => <div key={`${order.orderKind}-${order.id}`} className="admin-mobile-detail-line"><span>{formatDate(order.submittedAt, language)}</span><strong>{order.amountText} · {order.orderNumber}<br />{order.orderKind === 'shop' ? order.items.join('、') : order.courseName || '課程報名'}<br />{statusLabels[order.status] || order.status}</strong></div>)}</div> : <p className="admin-mobile-boundary">目前沒有與此信箱相符的付款紀錄。</p>}</article> : null}
              {studentTab === 'feedback' ? <article className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-sectionhead" style={{ marginTop: 0 }}><h2>訓練回饋</h2></div><div className="admin-mobile-detail-line"><span>最近回饋</span><strong>{formatDate(selectedStudent.lastFeedbackAt, language)}</strong></div><div className="admin-mobile-boundary"><strong>目前可用範圍：</strong>這裡只提供最近回饋時間；完整內容請到既有教練／學員頁面查看。</div></article> : null}
              {studentTab === 'notes' ? <AdminStudentEditor key={selectedStudent.id} studentId={selectedStudent.id} onSaved={onTransferred} /> : null}
            </div>
          </section>
        ) : null}

        {view === 'accounts' ? <section className="admin-mobile-screen admin-mobile-external"><AdminAccountManager onOpenCoaches={() => navigate('coachAccounts')} onOpenSeasons={() => navigate('seasons')} /></section> : null}
        {view === 'coaches' ? (
          <section className="admin-mobile-screen admin-mobile-external">
            <div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div>
            <h1 className="admin-mobile-page-title">出勤與代班</h1>
            <p className="admin-mobile-subtitle">簽到、請假、代班與學員出勤核對。</p>
            <div className="admin-mobile-coach"><AdminCoachDuty /></div>
          </section>
        ) : null}
        {view === 'coachAccounts' ? (
          <section className="admin-mobile-screen admin-mobile-external">
            <div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div>
            <h1 className="admin-mobile-page-title">教練帳號</h1>
            <p className="admin-mobile-subtitle">入職、離職、新教練加入與帳號狀態。</p>
            <div className="mt-4"><AdminCoachCreator runAction={mobileAction} /></div>
            {!listsReady ? <p role="status" className="admin-mobile-boundary">正在讀取名單...</p> : <>
            <div className="admin-mobile-card admin-mobile-detail-card" style={{ marginTop: 14 }}>
              <div className="admin-mobile-sectionhead" style={{ marginTop: 0 }}><h2>教練帳號登記</h2><span>{data.coachAccounts.length} 筆</span></div>
              <p className="admin-mobile-boundary">只登記既有公開教練資料的登入信箱；未註冊者等首次登入，已停用者不會自動恢復。</p>
              <div className="admin-mobile-form">
                <label className="admin-mobile-field"><span>公開教練身份</span><select className="admin-mobile-control" value={coachRegisterKey} onChange={(event) => { const key = event.target.value; const profile = availableCoachProfiles.find((item) => item.coachKey === key); setCoachRegisterKey(key); setCoachRegisterEmail(profile?.verificationEmail || '') }}><option value="">選擇要登記的教練</option>{availableCoachProfiles.map((profile) => <option key={profile.coachKey} value={profile.coachKey}>{profile.displayName}</option>)}</select></label>
                <label className="admin-mobile-field"><span>登入信箱</span><input className="admin-mobile-control" type="email" value={coachRegisterEmail} onChange={(event) => setCoachRegisterEmail(event.target.value)} placeholder="教練登入信箱" /></label>
                <button type="button" className="admin-mobile-button" data-tone="accent" disabled={Boolean(updatingId) || !coachRegisterKey || !coachRegisterEmail.trim()} onClick={() => void registerCoachAccount()}>登記教練帳號</button>
              </div>
            </div>
            <div className="admin-mobile-sectionhead" style={{ marginTop: 20 }}><h2>帳號狀態</h2><div className="admin-mobile-chiprow" role="tablist" aria-label="教練帳號狀態篩選">{([['all', '全部'], ['enabled', '已啟用'], ['pending', '待啟用'], ['disabled', '已停用']] as const).map(([id, label]) => <button type="button" role="tab" aria-selected={coachStatusFilter === id} key={id} className="admin-mobile-chip" data-active={coachStatusFilter === id} onClick={() => setCoachStatusFilter(id)}>{label}</button>)}</div></div>
            <div className="admin-mobile-stack" style={{ marginTop: 10 }}>
              {filteredCoachAccounts.map((account) => {
                const legacy = account.id.startsWith('legacy:')
                const statusTone = account.status === 'enabled' ? 'ok' : account.status === 'disabled' ? 'error' : 'wait'
                return <article key={account.id} className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-cardtop"><div><span className="admin-mobile-status" data-tone={statusTone}>{account.status === 'enabled' ? '教練已啟用' : account.status === 'disabled' ? '已停用' : '待啟用'}</span><h3 style={{ margin: '7px 0 0', color: '#092d3a' }}>{account.name}</h3><p className="admin-mobile-subtitle" style={{ marginTop: 4 }}>{account.email || '未提供信箱'}</p></div><span className="admin-mobile-status">{account.registered === null ? '帳號狀態暫不可查' : account.registered ? (account.emailConfirmed ? '信箱已驗證' : '待驗證') : '待首次登入'}</span></div><div className="admin-mobile-info"><div className="admin-mobile-info-line"><span>綁定學員</span><strong>{account.boundStudentCount} 位</strong></div><div className="admin-mobile-info-line"><span>負責課程</span><strong>{account.courses || '暫無資料'}</strong></div></div>{account.role === 'admin' ? <p className="admin-mobile-boundary"><strong>管理員權限保留：</strong>不可用教練停用操作。</p> : legacy ? <p className="admin-mobile-boundary">完成資料庫登記後可管理狀態。</p> : <button type="button" className="admin-mobile-button" data-tone={account.status === 'disabled' ? 'accent' : 'danger'} disabled={updatingId === account.id} onClick={() => void mobileAction(account.id, { action: 'set_coach_account_status', allowlistId: account.id, enabled: account.status === 'disabled' })}>{account.status === 'disabled' ? '重新啟用' : '停用教練帳號'}</button>}</article>
              })}
              {!filteredCoachAccounts.length ? <p className="admin-mobile-boundary">沒有符合條件的教練帳號。</p> : null}
            </div>
            </>}
          </section>
        ) : null}

        {view === 'seasons' && !listsReady ? <section className="admin-mobile-screen"><p role="status" className="admin-mobile-boundary">正在讀取名單...</p></section> : null}
        {view === 'seasons' && listsReady ? <section className="admin-mobile-screen admin-mobile-external"><div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div><div className="admin-mobile-segmented" role="tablist" aria-label="季度管理分段"><button type="button" role="tab" aria-selected={seasonSection === 'students'} data-active={seasonSection === 'students'} onClick={() => setSeasonSection('students')}>學員與統計</button><button type="button" role="tab" aria-selected={seasonSection === 'settings'} data-active={seasonSection === 'settings'} onClick={() => setSeasonSection('settings')}>季度設定</button></div>{seasonSection === 'students' ? <div className="admin-mobile-enrollment"><AdminEnrollmentAnalytics orders={data.orders} courseCapacity={data.courseCapacity} seasons={data.courseSeasons} syncSources={data.seasonSyncSources} runAction={mobileAction} updatingId={updatingId} onTransferred={onTransferred} /></div> : <div className="admin-mobile-content-manager"><AdminContentManager content={data.siteContent} courses={data.courses} seasons={data.courseSeasons} scope="seasons" onBack={() => setSeasonSection('students')} runAction={mobileAction} /></div>}</section> : null}
        {view === 'products' && !listsReady ? <section className="admin-mobile-screen"><p role="status" className="admin-mobile-boundary">正在讀取名單...</p></section> : null}
        {view === 'products' && listsReady ? <section className="admin-mobile-screen admin-mobile-external"><div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div><div className="admin-mobile-product"><AdminProductWorkspace products={data.products} runAction={mobileAction} onStateChange={setProductEditState} /></div><div className="admin-mobile-boundary"><strong>未儲存保護：</strong>{productEditState.dirty ? '目前商品有未儲存變更，請先儲存或放棄後再離開。' : '商品編輯器沿用現有圖片裁切、規格、上下架與刪除保護。'}</div></section> : null}
        {view === 'content' && !listsReady ? <section className="admin-mobile-screen"><p role="status" className="admin-mobile-boundary">正在讀取名單...</p></section> : null}
        {view === 'content' && listsReady ? <section className="admin-mobile-screen admin-mobile-external"><div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button></div><AdminContentManager content={data.siteContent} courses={data.courses} seasons={data.courseSeasons} scope="content" runAction={mobileAction} /></section> : null}

        {view === 'paymentAccounts' && !listsReady ? <section className="admin-mobile-screen"><p role="status" className="admin-mobile-boundary">正在讀取名單...</p></section> : null}
        {view === 'paymentAccounts' && listsReady ? <section className="admin-mobile-screen"><div className="admin-mobile-backrow"><button type="button" className="admin-mobile-back" onClick={() => navigate('overview')}><ArrowLeft className="h-4 w-4" />返回總覽</button><button type="button" className="admin-mobile-back" onClick={() => setAccountOpen(true)}>＋ 新增</button></div><h1 className="admin-mobile-page-title">收款帳戶</h1><AdminPaymentDisplay /><p className="admin-mobile-subtitle">上方維護對外匯款資料，下方帳戶池供內部對帳使用。</p><div className="admin-mobile-stack" style={{ marginTop: 14 }}>{data.paymentAccounts.map((account) => <article key={account.id} className="admin-mobile-card admin-mobile-detail-card"><div className="admin-mobile-cardtop"><div><span className="admin-mobile-status" data-tone={account.active ? 'ok' : 'wait'}>{account.active ? '啟用中' : '已停用'}</span><h2 style={{ margin: '7px 0 0', color: '#092d3a', fontSize: 16 }}>{account.label}</h2><p className="admin-mobile-subtitle" style={{ marginTop: 4 }}>{account.bank_name}{account.bank_code ? `（${account.bank_code}）` : ''} · {account.account_name}</p></div><span className="admin-mobile-status">權重 {account.weight}</span></div><div className="admin-mobile-boundary" style={{ marginTop: 12, color: '#092d3a', fontSize: 13, fontWeight: 900 }}>{accountMask(account)}</div><div className="admin-mobile-cardtop" style={{ marginTop: 10 }}><span className="admin-mobile-subtitle" style={{ margin: 0 }}>最近分配：{formatDate(account.last_assigned_at, language)}</span><button type="button" className="admin-mobile-button" disabled={updatingId === `account-${account.id}`} onClick={() => void mobileAction(`account-${account.id}`, { action: 'toggle_payment_account', accountId: account.id, active: !account.active })}>{account.active ? '停用' : '啟用'}</button></div></article>)}</div><button type="button" className="admin-mobile-button" data-tone="primary" style={{ width: '100%', marginTop: 12 }} onClick={() => setAccountOpen(true)}>＋ 新增收款帳戶</button></section> : null}
      </div>

      <nav className="admin-mobile-bottomnav" aria-label="管理員主要導航">
        <div className="mobile-bottom-nav-inner">
        {([['overview', '總覽', LayoutDashboard], ['reconciliation', '對帳', Landmark], ['students', '學員', UsersRound], ['coaches', '教練', UserCog], ['more', '更多', Menu]] as const).map(([id, label, Icon]) => {
          const active = navActive === id
          const count = id === 'overview' ? (data.overview.pendingOrderCount ?? 0) + (data.overview.openAttendanceAnomalyCount ?? 0) + (feedbackSummary?.unread ?? 0) : id === 'reconciliation' ? data.overview.pendingOrderCount ?? 0 : id === 'coaches' ? data.overview.openAttendanceAnomalyCount ?? 0 : id === 'more' ? feedbackSummary?.unread ?? 0 : 0
          const countLabel = id === 'overview' ? '項待處理' : id === 'reconciliation' ? '筆待核對' : id === 'coaches' ? '筆出勤異常' : '則未讀回報'
          return <button type="button" key={id} className={`admin-mobile-navbutton mobile-bottom-nav-item${active ? ' is-active' : ''}`} data-active={active} aria-current={active ? 'page' : undefined} aria-label={count > 0 ? `${label}，${count} ${countLabel}` : label} onClick={() => id === 'more' ? setMoreOpen(true) : navigate(id as MobileView)}><span className="mobile-bottom-nav-icon"><Icon aria-hidden="true" /></span><span>{label}</span>{count > 0 ? <span className="admin-mobile-count">{count}</span> : null}</button>
        })}
        </div>
      </nav>

      {moreOpen ? <div className="admin-mobile-sheet-layer" role="dialog" aria-modal="true" aria-labelledby="admin-mobile-more-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setMoreOpen(false) }}><section className="admin-mobile-sheet"><div className="admin-mobile-sheet-handle" /><div className="admin-mobile-sheet-head"><div><h2 id="admin-mobile-more-title">更多管理功能</h2><p>教練帳號、季度、商品、內容與收款帳戶集中在這裡。</p></div><button type="button" className="admin-mobile-iconbutton" aria-label="關閉更多管理功能" onClick={() => setMoreOpen(false)}><X className="h-5 w-5" aria-hidden="true" /></button></div><div className="admin-mobile-sheet-grid"><button type="button" className="admin-mobile-more-item" onClick={() => navigate('coachAccounts')}><UserCog className="h-5 w-5" aria-hidden="true" /><strong>教練帳號</strong><small>入職、離職、新教練與帳號狀態</small></button><button type="button" className="admin-mobile-more-item" onClick={() => navigate('accounts')}><UserCog className="h-5 w-5" aria-hidden="true" /><strong>帳號與權限</strong><small>管理員授權與帳號診斷</small></button><button type="button" className="admin-mobile-more-item" onClick={()=>navigate('feedback')}><MessageCircleWarning className="h-5 w-5" aria-hidden="true" /><strong>問題回報</strong><small>{feedbackSummary ? feedbackSummary.pending+' 則待處理 · '+feedbackSummary.unread+' 則未讀' : '查看網站回報與處理進度'}</small></button><button type="button" className="admin-mobile-more-item" onClick={() => navigate('seasons')}><CalendarRange className="h-5 w-5" aria-hidden="true" /><strong>季度管理</strong><small>招生季度、課程與統計</small></button><button type="button" className="admin-mobile-more-item" onClick={() => navigate('products')}><Boxes className="h-5 w-5" aria-hidden="true" /><strong>商城商品</strong><small>內容、規格、庫存與上下架</small></button><button type="button" className="admin-mobile-more-item" onClick={() => navigate('content')}><PanelsTopLeft className="h-5 w-5" aria-hidden="true" /><strong>內容中心</strong><small>首頁、公開頁面與教練資料</small></button><button type="button" className="admin-mobile-more-item" onClick={() => navigate('paymentAccounts')}><Landmark className="h-5 w-5" aria-hidden="true" /><strong>收款帳戶</strong><small>通道、權重與啟用狀態</small></button></div></section></div> : null}

      {bindOpen && selectedStudent ? <div className="admin-mobile-sheet-layer" role="dialog" aria-modal="true" aria-label="任課教練關聯"><section className="admin-mobile-sheet"><h2>依入帳班級自動關聯</h2><p className="mt-3">{selectedStudent.name}：{selectedStudent.bindings.map((binding) => binding.coachName).join("、") || "尚無正式教練關聯"}</p><p className="mt-3">請在季度管理調整班級任課教練；臨時代班請在出勤與代班處理。不再單獨新增或解除綁定。</p><button type="button" className="admin-mobile-button mt-4" onClick={() => setBindOpen(false)}>關閉</button></section></div> : null}

      {accountOpen ? (
        <div className="admin-mobile-sheet-layer" role="dialog" aria-modal="true" aria-labelledby="admin-mobile-account-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setAccountOpen(false) }}>
          <section className="admin-mobile-sheet">
            <div className="admin-mobile-sheet-handle" />
            <div className="admin-mobile-sheet-head">
              <div><h2 id="admin-mobile-account-title">新增收款帳戶</h2><p>建立後加入對帳帳戶池，可隨時停用。</p></div>
              <button type="button" className="admin-mobile-iconbutton" aria-label="關閉新增收款帳戶" onClick={() => setAccountOpen(false)}><X className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <div className="admin-mobile-form">
              {([['label', '通道名稱 *', '例如 A 帳戶'], ['accountName', '戶名 *', '輸入銀行戶名'], ['bankName', '銀行名稱 *', '銀行'], ['bankCode', '銀行代碼', '000'], ['accountNumber', '收款帳號 *', '輸入完整帳號'], ['weight', '分配權重', '1']] as const).map(([field, label, placeholder]) => (
                <label key={field} className="admin-mobile-field"><span>{label}</span><input className="admin-mobile-control" value={accountForm[field]} onChange={(event) => setAccountForm((current) => ({ ...current, [field]: field === 'weight' ? event.target.value.replace(/\D/g, '') : event.target.value }))} placeholder={placeholder} inputMode={field === 'weight' || field === 'bankCode' || field === 'accountNumber' ? 'numeric' : undefined} /></label>
              ))}
            </div>
            {actionError || mobileError ? <p ref={accountErrorRef} tabIndex={-1} role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold leading-6 text-red-700">{actionError || mobileError}</p> : null}
            <div className="admin-mobile-sheet-actions">
              <button type="button" className="admin-mobile-button" onClick={() => setAccountOpen(false)}>取消</button>
              <button type="button" className="admin-mobile-button" data-tone="accent" disabled={Boolean(updatingId)} onClick={() => void createPaymentAccount()}>建立帳戶</button>
            </div>
          </section>
        </div>
      ) : null}

      {!accountOpen && (actionMessage || actionError || mobileMessage || mobileError) ? <div className="admin-mobile-notice" data-tone={actionError || mobileError ? 'error' : 'success'} role={actionError || mobileError ? 'alert' : 'status'} style={{ position: 'absolute', zIndex: 60, right: 14, bottom: 82, left: 14, boxShadow: '0 10px 30px rgba(9,45,58,.12)' }}>{actionError || mobileError || actionMessage || mobileMessage}</div> : null}
    </section>
  )
}
