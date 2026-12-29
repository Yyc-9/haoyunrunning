'use client'

import { confirmAdminWorkspaceChange } from '@/lib/admin-unsaved-changes'

import { AdminCoachAccountsPanel } from '@/components/admin/AdminCoachAccountsPanel'
import { AdminPaymentAccountsPanel } from '@/components/admin/AdminPaymentAccountsPanel'
import { AdminStudentsPanel } from '@/components/admin/AdminStudentsPanel'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAdminVisualViewport } from '@/components/admin/use-admin-visual-viewport'
import { useLanguage } from '@/app/language-context'
import { useAuth } from '@/app/providers'
import Link from 'next/link'
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  MessageCircleWarning,
  Landmark,
  PanelsTopLeft,
  UserCog,
  UsersRound,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { CourseBillingConfig } from '@/lib/course-pricing'
import type { CourseOverride, SiteContent } from '@/lib/site-content'
import AdminContentManager from '@/components/admin/AdminContentManager'
import AdminEnrollmentAnalytics from '@/components/admin/AdminEnrollmentAnalytics'
import AdminProductWorkspace from '@/components/admin/AdminProductWorkspace'
import type { ProductEditState } from '@/lib/admin-products'
import AdminBankReconciliation from '@/components/admin/AdminBankReconciliation'
import AdminCoachDuty from '@/components/admin/AdminCoachDuty'
import AdminAccountManager from '@/components/admin/AdminAccountManager'
import AdminSeasonOverview from '@/components/admin/AdminSeasonOverview'
import AdminFeedback, { FeedbackOverview, useFeedbackSummary } from '@/components/admin/AdminFeedback'
import AdminMobileDashboard from '@/components/admin/AdminMobileDashboard'
import { announceSiteContentUpdated } from '@/lib/site-content-sync'
import { readStoredSupabaseSession } from '@/lib/signed-in-view-cache'
import { clearAdminDashboardCache, hydrateAdminDashboard, readCachedAdminDashboard, writeAdminDashboardCache } from '@/lib/admin-dashboard-cache'
import type {
  AdminDashboardPayload,
  AdminCoachAccount,
  CourseCapacityRow,
  CourseSeasonSyncSource,
  AdminCourseSummary,
  AdminStudent,
  AdminCoach,
  AdminOrder,
  AdminProduct,
  PaymentAccount,
} from '@/lib/admin-dashboard-types'

export type {
  AdminDashboardPayload,
  AdminCoachAccount,
  CourseCapacityRow,
  CourseSeasonSyncSource,
  AdminCourseSummary,
  AdminStudent,
  AdminCoach,
  AdminOrder,
  AdminProduct,
  PaymentAccount,
}

type AdminTab = 'overview' | 'students' | 'coachAttendance' | 'coachAccounts' | 'seasons' | 'products' | 'content' | 'reconciliation' | 'paymentAccounts' | 'feedback' | 'accounts'

const tabs: Array<{ id: AdminTab; group: string; label: string; description: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', group: '', label: '總覽', description: '掌握待處理事項、報名與營運概況。', icon: LayoutDashboard },
  { id: 'students', group: '學員', label: '學員名單', description: '查找學員、課程、匯款與課表權限。', icon: UsersRound },
  { id: 'coachAttendance', group: '教練', label: '出勤與代班', description: '查看今日到課、請假與代班。', icon: ClipboardCheck },
  { id: 'coachAccounts', group: '教練', label: '教練帳號', description: '登記公開教練的登入信箱，並管理啟用狀態。', icon: UserCog },
  { id: 'reconciliation', group: '訂單與收款', label: '銀行對帳', description: '匯入銀行資料並完成人工入帳核對。', icon: FileSpreadsheet },
  { id: 'paymentAccounts', group: '訂單與收款', label: '收款帳戶', description: '維護課程匯款所使用的官方帳戶。', icon: Landmark },
  { id: 'seasons', group: '課程與商品', label: '季度管理', description: '管理招生季度、課程資料與學員名單。', icon: CalendarRange },
  { id: 'products', group: '課程與商品', label: '商城商品', description: '維護商品內容、庫存與上下架狀態。', icon: Boxes },
  { id: 'content', group: '網站', label: '內容中心', description: '更新網站圖片、文字與公開頁面內容。', icon: PanelsTopLeft },
  { id: 'feedback', group: '網站', label: '問題回報', description: '查看網站回報、內部備註與處理進度。', icon: MessageCircleWarning },
  { id: 'accounts', group: '系統', label: '帳號與權限', description: '管理超級管理員授權與帳號診斷。', icon: UserCog },
]


async function getAccessToken() {
  if (!supabase) return null

  const {
    data: { session },
  } = await supabase.auth.getSession()

  return session?.access_token ?? null
}

async function fetchAdminDashboard(scope: 'overview' | 'lists') {
  const token = await getAccessToken()
  if (!token) {
    throw new Error('請先登入管理員帳號。')
  }

  const response = await fetch(scope === 'overview' ? '/api/admin?scope=overview' : '/api/admin?scope=lists', {
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  const payload = (await response.json().catch(() => ({}))) as Partial<AdminDashboardPayload> & { error?: string }
  if (!response.ok) {
    const error = new Error(payload.error || '讀取管理員後台失敗。') as Error & { status?: number }
    error.status = response.status
    throw error
  }
  if (!payload.admin?.id || !payload.overview) {
    throw new Error('讀取管理員後台失敗。')
  }
  const sessionUserId = readStoredSupabaseSession()?.user.id
  if (sessionUserId && payload.admin.id !== sessionUserId) {
    const error = new Error('目前帳號沒有管理員權限。') as Error & { status?: number }
    error.status = 403
    throw error
  }

  return hydrateAdminDashboard({ ...payload, admin: payload.admin, overview: payload.overview })
}

function rememberDashboard(data: AdminDashboardPayload) {
  const sessionUserId = readStoredSupabaseSession()?.user.id
  if (sessionUserId && data.admin?.id === sessionUserId) writeAdminDashboardCache(sessionUserId, data)
}

async function adminAction(body: Record<string, unknown>) {
  const token = await getAccessToken()
  if (!token) {
    throw new Error('請先登入管理員帳號。')
  }

  const response = await fetch('/api/admin', {
    method: 'PATCH',
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string
    message?: string
    siteContent?: SiteContent
    courses?: AdminCourseSummary[]
    seasonCourse?: { season_id: string; course_slug: string; course_data: CourseOverride; capacity: number; billing_config: CourseBillingConfig }
    displayOrders?: Array<{ season_id: string; course_slug: string; course_data: CourseOverride }>
  }
  if (!response.ok) {
    throw new Error(payload.error || '操作失敗。')
  }

  return payload
}

function ListsPending() {
  return (
    <div role="status" className="apple-card flex flex-col items-center p-10 text-center text-sm font-semibold text-apple-gray-600">
      <Loader2 className="mb-3 h-5 w-5 animate-spin text-apple-gray-500" />
      正在讀取名單...
    </div>
  )
}

export default function AdminDashboardClient() {
  useAdminVisualViewport()
  const { language } = useLanguage()
  const { user, isLoading: isAuthLoading } = useAuth()
  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [data, setData] = useState<AdminDashboardPayload | null>(null)
  const feedbackSummary = useFeedbackSummary(Boolean(data))
  const dashboardRequestId = useRef(0)
  const initialQuietRefresh = useRef(false)
  const editedDuringInitialRefresh = useRef(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const [seasonView, setSeasonView] = useState<'settings' | 'students'>('students')
  const [studentQuery, setStudentQuery] = useState('')
  const [editingStudentId, setEditingStudentId] = useState('')
  const [coachQuery, setCoachQuery] = useState('')
  const [productEditState, setProductEditState] = useState<ProductEditState>({ dirty: false, busy: false })
  const [selectedCoachAccountKey, setSelectedCoachAccountKey] = useState('')
  const [selectedCoachAccountEmail, setSelectedCoachAccountEmail] = useState('')
  const [studentPlanFilter, setStudentPlanFilter] = useState<'all' | 'enabled' | 'missing'>('all')
  const [coachStatusFilter, setCoachStatusFilter] = useState<'all' | 'enabled' | 'pending' | 'disabled'>('all')
  const [accountForm, setAccountForm] = useState({
    label: '',
    accountName: '',
    bankName: '',
    bankCode: '',
    accountNumber: '',
    weight: '1',
  })

  const loadDashboard = useCallback(async (background = false) => {
    const requestId = ++dashboardRequestId.current
    const quiet = initialQuietRefresh.current
    initialQuietRefresh.current = false
    if (!background) setIsLoading(true)
    if (!quiet) setError('')

    const fail = (loadError: unknown) => {
      if (requestId !== dashboardRequestId.current) return false
      const status = loadError instanceof Error && 'status' in loadError ? Number((loadError as { status?: number }).status) : 0
      const sessionUserId = readStoredSupabaseSession()?.user.id
      if ((status === 401 || status === 403) && sessionUserId) {
        clearAdminDashboardCache(sessionUserId)
        setData(null)
      } else if (!background) setMessage('')
      if (!(quiet && status !== 401 && status !== 403)) {
        setError(background && !quiet ? '變更已儲存，但重新讀取失敗。請重新整理確認最新資料，不必重複提交。' : loadError instanceof Error ? loadError.message : '讀取管理員後台失敗。')
      }
      return false
    }

    try {
      if (!background) {
        const overview = await fetchAdminDashboard('overview')
        if (requestId !== dashboardRequestId.current) return false
        rememberDashboard(overview)
        if (!(quiet && editedDuringInitialRefresh.current)) setData(overview)
        setIsLoading(false)
      }

      const lists = await fetchAdminDashboard('lists')
      if (requestId !== dashboardRequestId.current) return false
      const ready = { ...lists, details: 'ready' as const }
      rememberDashboard(ready)
      if (quiet && editedDuringInitialRefresh.current) {
        setData((current) => current?.details === 'ready' ? current : ready)
        return true
      }
      setData(ready)
      return true
    } catch (loadError) {
      return fail(loadError)
    } finally {
      if (!background && requestId === dashboardRequestId.current) setIsLoading(false)
    }
  }, [])

  useLayoutEffect(() => {
    const userId = readStoredSupabaseSession()?.user.id
    if (!userId) return
    const cached = readCachedAdminDashboard(userId)
    if (!cached) return
    setData(cached)
    setIsLoading(false)
  }, [])

  useEffect(() => {
    const userId = readStoredSupabaseSession()?.user.id
    const cached = userId ? readCachedAdminDashboard(userId) : null
    initialQuietRefresh.current = Boolean(cached)
    void loadDashboard(Boolean(cached))
  }, [loadDashboard])

  useEffect(() => {
    if (isAuthLoading || !user || user.role === 'admin') return
    clearAdminDashboardCache(user.id)
    setData(null)
    setIsLoading(false)
    setError((current) => current || '目前帳號沒有管理員權限。')
  }, [isAuthLoading, user])

  useEffect(() => {
    if (!message && !(error && data)) return
    const timer = window.setTimeout(() => {
      setMessage('')
      if (data) setError('')
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [data, error, message])

  const filteredStudents = useMemo(() => {
    const text = studentQuery.trim().toLowerCase()

    return (data?.students ?? []).filter((student) => {
      if (studentPlanFilter === 'enabled' && !student.planEnabled) return false
      if (studentPlanFilter === 'missing' && student.planEnabled) return false
      if (!text) return true

      return [
        student.name,
        student.email,
        student.boundCoachNames,
        student.program,
        student.paymentCourse,
        student.paymentStatus,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(text))
    })
  }, [data?.students, studentPlanFilter, studentQuery])
  const filteredCoachAccounts = useMemo(() => {
    const text = coachQuery.trim().toLowerCase()

    return (data?.coachAccounts ?? []).filter((account) => {
      if (coachStatusFilter !== 'all' && account.status !== coachStatusFilter) return false
      if (!text) return true

      return [account.name, account.email, account.role || '', account.status, account.courses, account.publicProfileName]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(text))
    })
  }, [coachQuery, coachStatusFilter, data?.coachAccounts])
  const availableCoachAccountProfiles = useMemo(() => {
    const registeredKeys = new Set((data?.coachAccounts ?? []).map((account) => account.coachKey))
    return (data?.coachPublicProfiles ?? []).filter((profile) => !registeredKeys.has(profile.coachKey))
  }, [data?.coachAccounts, data?.coachPublicProfiles])
  const enabledCoachAccountCount = (data?.coachAccounts ?? []).filter((account) => account.status === 'enabled').length
  const pendingCoachAccountCount = (data?.coachAccounts ?? []).filter((account) => account.status === 'pending').length
  const activeTabDefinition = tabs.find((tab) => tab.id === activeTab) ?? tabs[0]
  const ActiveTabIcon = activeTabDefinition.icon
  const actionBusy = useRef(false)
  async function runAction(id: string, action: Record<string, unknown>) {
    if (actionBusy.current) return false
    actionBusy.current = true
    setUpdatingId(id)
    setError('')
    setMessage('')

    try {
      const result = await adminAction(action)
      // An older background response must not overwrite the just-saved course name.
      dashboardRequestId.current += 1
      setMessage(result.message || '操作已完成。')
      if (['save_site_content', 'save_site_contents'].includes(String(action.action)) && result.siteContent && result.courses) {
        setData((current) => current ? {
          ...current,
          siteContent: result.siteContent!,
          courses: result.courses!,
        } : current)
        announceSiteContentUpdated(result.siteContent)
      } else if (action.action === 'save_season_course' && result.seasonCourse) {
        const saved = result.seasonCourse
        setData((current) => current ? {
          ...current,
          courseSeasons: current.courseSeasons.map((season) => season.id === saved.season_id ? {
            ...season,
            courseOverrides: { ...season.courseOverrides, [saved.course_slug]: saved.course_data },
            courseCapacities: { ...season.courseCapacities, [saved.course_slug]: saved.capacity },
            courseBillingConfigs: { ...season.courseBillingConfigs, [saved.course_slug]: saved.billing_config },
          } : season),
          courseCapacity: current.courseCapacity.map((course) => course.seasonId === saved.season_id && course.slug === saved.course_slug ? {
            ...course,
            name: saved.course_data.name || course.name,
            capacity: saved.capacity,
            remaining: Math.max(0, saved.capacity - course.registeredCount),
          } : course),
          orders: current.orders.map((order) => order.orderKind === 'course' && order.seasonId === saved.season_id && order.courseSlug === saved.course_slug
            ? { ...order, courseName: saved.course_data.name || order.courseName } : order),
        } : current)
        announceSiteContentUpdated()
      } else if (action.action === 'save_course_display_order' && result.displayOrders) {
        const displayOrders = result.displayOrders
        setData((current) => current ? {
          ...current,
          courseSeasons: current.courseSeasons.map((season) => {
            const updates = displayOrders.filter((item) => item.season_id === season.id)
            if (!updates.length) return season
            return {
              ...season,
              courseOverrides: {
                ...season.courseOverrides,
                ...Object.fromEntries(updates.map((item) => [item.course_slug, item.course_data])),
              },
            }
          }),
        } : current)
        announceSiteContentUpdated()
      } else {
        if (['save_coach_public_profile', 'activate_course_season', 'update_course_season_status', 'delete_season_course', 'create_season_course', 'duplicate_season_course'].includes(String(action.action))) announceSiteContentUpdated()
        if (!await loadDashboard(true)) return false
      }
      return true
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : '操作失敗。')
      return false
    } finally {
      actionBusy.current = false
      setUpdatingId('')
    }
  }

  async function createPaymentAccount() {
    const created = await runAction('create-payment-account', {
      action: 'create_payment_account',
      label: accountForm.label,
      accountName: accountForm.accountName,
      bankName: accountForm.bankName,
      bankCode: accountForm.bankCode,
      accountNumber: accountForm.accountNumber,
      weight: Number(accountForm.weight || 1),
    })
    if (created) {
      setAccountForm({
        label: '',
        accountName: '',
        bankName: '',
        bankCode: '',
        accountNumber: '',
        weight: '1',
      })
    }
  }

  async function registerCoachAccount() {
    if (!selectedCoachAccountKey || !selectedCoachAccountEmail.trim()) return
    const created = await runAction('register-coach-account', {
      action: 'register_coach_account',
      coachKey: selectedCoachAccountKey,
      verificationEmail: selectedCoachAccountEmail,
    })
    if (created) {
      setSelectedCoachAccountKey('')
      setSelectedCoachAccountEmail('')
    }
  }

  function renderStudentBindingControls(student: AdminStudent) {
    return (
      <p className="whitespace-normal break-words text-xs leading-5 text-apple-gray-600">{student.bindings.length ? '已依入帳班級自動關聯。' : '尚無已入帳班級關聯。'}</p>
    )
  }

  if (isLoading && !data) {
    return (
      <div className="admin-shell min-h-screen bg-gradient-to-b from-white via-apple-gray-50 to-white pt-24">
        <div data-hy-admin-wait="" className="container mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-apple-gray-500" />
          <p className="mt-4 font-semibold text-apple-gray-600">正在讀取管理員後台...</p>
        </div>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="admin-shell min-h-screen bg-gradient-to-b from-white via-apple-gray-50 to-white pt-24">
        <section className="container mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <div className="apple-card p-8">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
            <h1 className="mt-4 text-3xl font-black text-apple-gray-900">無法進入管理員後台</h1>
            <p className="mt-3 leading-7 text-apple-gray-600">{error}</p>
            <Link href="/" className="apple-button-primary mt-6 inline-flex px-6 py-3">
              返回首頁
            </Link>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div onChangeCapture={() => { editedDuringInitialRefresh.current = true }} className={`admin-shell min-h-screen bg-gradient-to-b from-white via-apple-gray-50 to-white pt-24 ${activeTab === 'products' ? 'admin-products-mode' : ''}`}>
      {data ? <AdminMobileDashboard data={data} listsReady={data.details !== 'pending'} feedbackSummary={feedbackSummary} runAction={runAction} updatingId={updatingId} actionMessage={message} actionError={error} onTransferred={async () => { await loadDashboard(true) }} /> : null}
      <section className="admin-desktop-shell px-4 py-10 sm:px-6 lg:px-8">
        <div className="admin-dashboard-grid container mx-auto max-w-[1600px]">
          <div className="admin-dashboard-header mb-8 lg:mb-7">
            <div className="admin-dashboard-heading">
              <h1 className="text-4xl font-black text-apple-gray-900 md:text-5xl">管理員後台</h1>
              <p className="mt-3 max-w-3xl text-base leading-7 text-apple-gray-600">
                集中管理學員、教練、季度、網站內容與課程匯款資料。
              </p>
            </div>
            <div key={activeTab} className="admin-dashboard-context hidden lg:flex" aria-live="polite">
              <span className="admin-dashboard-context-icon" aria-hidden="true"><ActiveTabIcon className="h-5 w-5" /></span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#64808b]">目前工作區</p>
                <p className="mt-0.5 font-black text-[#092d3a]">{activeTabDefinition.label}</p>
                <p className="mt-1 text-xs leading-5 text-[#526a74]">{activeTabDefinition.description}</p>
              </div>
            </div>
          </div>

          <nav aria-label="管理員後台導航" className="admin-dashboard-sidebar mb-8 overflow-x-auto lg:sticky lg:top-24 lg:mb-0 lg:overflow-visible">
            <div className="admin-sidebar-panel min-w-max rounded-3xl bg-white/85 p-2 shadow-sm ring-1 ring-black/10 backdrop-blur lg:min-w-0 lg:rounded-2xl lg:shadow-none lg:backdrop-blur-none">
              <div className="admin-sidebar-identity hidden lg:block">
                <div className="flex items-center gap-2 text-xs font-bold text-white/70">
                  <span className="admin-live-dot" aria-hidden="true" />
                  正式資料已連線
                </div>
                <p className="mt-3 text-lg font-black text-white">營運工作台</p>
                <p className="mt-1 truncate text-xs text-white/55">{data?.admin.name || data?.admin.email}</p>
              </div>
              <div className="admin-sidebar-tabs flex min-w-max gap-2 lg:min-w-0 lg:flex-col lg:gap-0">
                {tabs.reduce<Array<{ label: string; items: typeof tabs }>>((groups, tab) => {
                  const last = groups[groups.length - 1]
                  if (last && last.label === tab.group) last.items.push(tab)
                  else groups.push({ label: tab.group, items: [tab] })
                  return groups
                }, []).map((group) => (
                  <div key={group.label || 'overview'} className="admin-sidebar-group">
                    {group.label ? <p className="admin-sidebar-group-label">{group.label}</p> : null}
                    {group.items.map((tab) => {
                      const Icon = tab.icon
                      const active = activeTab === tab.id
                      const count = tab.id === 'overview'
                        ? data?.overview.pendingOrderCount ?? 0
                        : tab.id === 'coachAttendance'
                          ? data?.overview.openAttendanceAnomalyCount ?? 0
                          : tab.id === 'feedback' ? feedbackSummary?.unread ?? 0 : 0

                      return (
                        <button
                          key={tab.id}
                          id={`admin-tab-${tab.id}`}
                          type="button"
                          onClick={() => {
                            if (tab.id === activeTab) return
                            if (!confirmAdminWorkspaceChange()) return
                            if (activeTab === 'products' && productEditState.busy) return
                            if (activeTab === 'products' && productEditState.dirty && !window.confirm(language === 'en' ? 'This product has unsaved changes. Discard them and switch workspaces?' : '商品有未儲存的變更。確定放棄並切換工作區？')) return
                            setProductEditState({ dirty: false, busy: false })
                            setActiveTab(tab.id)
                          }}
                          aria-current={active ? 'page' : undefined}
                          aria-controls={`admin-panel-${tab.id}`}
                          data-active={active ? 'true' : 'false'}
                          className={`admin-sidebar-tab inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition lg:min-h-12 lg:w-full lg:justify-start lg:rounded-xl ${
                            active ? 'bg-black text-white' : 'text-apple-gray-600 hover:bg-apple-gray-100 hover:text-apple-gray-900'
                          }`}
                        >
                          <span className="admin-sidebar-icon" aria-hidden="true"><Icon className="h-4 w-4" /></span>
                          <span className="whitespace-nowrap">{tab.label}</span>
                          {count > 0 ? <span className="admin-sidebar-count">{count}</span> : null}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
              <div className="admin-sidebar-footer hidden lg:block">
                <p className="text-xs font-bold text-white/55">超級管理員</p>
                <p className="mt-1 truncate text-xs text-white/80">{data?.admin.email}</p>
              </div>
            </div>
          </nav>

          {message ? (
            <div role="status" className="admin-toast fixed right-4 top-24 z-[70] flex max-w-sm items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-lg sm:right-6">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {message}
            </div>
          ) : null}
          {error ? (
            <div role="alert" className="admin-toast fixed right-4 top-24 z-[70] flex max-w-sm items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 shadow-lg sm:right-6">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          ) : null}

          <div
            key={activeTab}
            id={`admin-panel-${activeTab}`}
            role="region"
            aria-labelledby={`admin-tab-${activeTab}`}
            className="admin-dashboard-workspace"
          >
            {data?.details === 'pending' && ['students', 'coachAccounts', 'products', 'content', 'seasons', 'reconciliation', 'paymentAccounts'].includes(activeTab) ? <ListsPending /> : null}
            {activeTab === 'overview' && data ? <><FeedbackOverview summary={feedbackSummary} onOpen={()=>setActiveTab('feedback')} /><AdminSeasonOverview data={data} /></> : null}
            {activeTab === 'feedback' && data ? <AdminFeedback /> : null}

          {activeTab === 'students' && data && data.details !== 'pending' ? (
            <AdminStudentsPanel
              language={language}
              filteredStudents={filteredStudents}
              studentQuery={studentQuery}
              setStudentQuery={setStudentQuery}
              studentPlanFilter={studentPlanFilter}
              setStudentPlanFilter={setStudentPlanFilter}
              editingStudentId={editingStudentId}
              setEditingStudentId={setEditingStudentId}
              loadDashboard={loadDashboard}
              renderStudentBindingControls={renderStudentBindingControls}
            />
          ) : null}

          {activeTab === 'accounts' && data ? <AdminAccountManager onOpenCoaches={() => setActiveTab('coachAccounts')} onOpenSeasons={() => setActiveTab('seasons')} /> : null}
          {activeTab === 'coachAttendance' && data ? (
            <section className="apple-card overflow-hidden">
              <div className="border-b border-black/10 px-5 py-4">
                <p className="text-xs font-black tracking-wide text-apple-gray-500">教練</p>
                <h2 className="mt-1 text-xl font-black text-apple-gray-900">出勤與代班</h2>
                <p className="mt-1 text-sm leading-6 text-apple-gray-600">今日到課、請假與代班在這裡處理。登入信箱與啟用狀態請到「教練帳號」。</p>
              </div>
              <AdminCoachDuty />
            </section>
          ) : null}
          {activeTab === 'coachAccounts' && data ? (
            <AdminCoachAccountsPanel
              language={language}
              data={data}
              runAction={runAction}
              updatingId={updatingId}
              selectedCoachAccountKey={selectedCoachAccountKey}
              setSelectedCoachAccountKey={setSelectedCoachAccountKey}
              selectedCoachAccountEmail={selectedCoachAccountEmail}
              setSelectedCoachAccountEmail={setSelectedCoachAccountEmail}
              registerCoachAccount={registerCoachAccount}
              availableCoachAccountProfiles={availableCoachAccountProfiles}
              enabledCoachAccountCount={enabledCoachAccountCount}
              pendingCoachAccountCount={pendingCoachAccountCount}
              coachQuery={coachQuery}
              setCoachQuery={setCoachQuery}
              coachStatusFilter={coachStatusFilter}
              setCoachStatusFilter={setCoachStatusFilter}
              filteredCoachAccounts={filteredCoachAccounts}
            />
          ) : null}

          {activeTab === 'products' && data && data.details !== 'pending' ? (
            <AdminProductWorkspace products={data.products} runAction={runAction} onStateChange={setProductEditState} />
          ) : null}

              {activeTab === 'content' && data && data.details !== 'pending' ? (
                <AdminContentManager content={data.siteContent} courses={data.courses} seasons={data.courseSeasons} scope="content" runAction={runAction} />
              ) : null}

              {activeTab === 'seasons' && data && data.details !== 'pending' ? (
                <section className="space-y-5">
                  <div className="flex flex-col gap-4 border-b border-black/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-apple-gray-950">季度管理</h2>
                      <p className="mt-1 text-sm font-semibold text-apple-gray-500">季度設定、課程資料、歷史學員與招生統計集中在這裡。</p>
                    </div>
                    <div className="grid grid-cols-2 rounded-lg bg-apple-gray-100 p-1" role="tablist" aria-label="季度管理內容">
                      <button type="button" role="tab" aria-selected={seasonView === 'students'} onClick={() => setSeasonView('students')} className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold transition ${seasonView === 'students' ? 'bg-white text-black shadow-sm' : 'text-apple-gray-500 hover:text-black'}`}><BarChart3 className="h-4 w-4" />學員與統計</button>
                      <button type="button" role="tab" aria-selected={seasonView === 'settings'} onClick={() => setSeasonView('settings')} className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold transition ${seasonView === 'settings' ? 'bg-white text-black shadow-sm' : 'text-apple-gray-500 hover:text-black'}`}><CalendarRange className="h-4 w-4" />季度設定</button>
                    </div>
                  </div>
                  {seasonView === 'students' ? (
                    <AdminEnrollmentAnalytics orders={data.orders} courseCapacity={data.courseCapacity} seasons={data.courseSeasons} syncSources={data.seasonSyncSources} runAction={runAction} updatingId={updatingId} onTransferred={async () => { await loadDashboard(true) }} />
                  ) : (
                    <><AdminContentManager content={data.siteContent} courses={data.courses} seasons={data.courseSeasons} scope="seasons" onBack={() => setSeasonView('students')} runAction={runAction} /></>
                  )}
                </section>
              ) : null}

	          {activeTab === 'reconciliation' && data && data.details !== 'pending' ? (
	            <AdminBankReconciliation paymentAccounts={data.paymentAccounts} />
	          ) : null}

          {activeTab === 'paymentAccounts' && data && data.details !== 'pending' ? (
            <AdminPaymentAccountsPanel
              language={language}
              paymentAccounts={data.paymentAccounts}
              accountForm={accountForm}
              setAccountForm={setAccountForm}
              createPaymentAccount={createPaymentAccount}
              updatingId={updatingId}
              runAction={runAction}
            />
          ) : null}
          </div>

        </div>
      </section>
    </div>
  )
}
