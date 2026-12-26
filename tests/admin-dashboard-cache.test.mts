import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'
import type { AdminDashboardPayload } from '../app/admin/AdminDashboardClient.tsx'

registerHooks({ resolve(specifier, context, next) {
  return specifier.startsWith('@/') ? next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context) : next(specifier, context)
} })

const {
  adminOverviewCacheSnapshot,
  clearAdminDashboardCache,
  readCachedAdminDashboard,
  selectCachedAdminDashboard,
  writeAdminDashboardCache,
} = await import('../lib/admin-dashboard-cache.ts')
const { clearAllSignedInViews } = await import('../lib/signed-in-view-cache.ts')

function installStorage() {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: {
      get length() { return store.size },
      key(index: number) { return [...store.keys()][index] ?? null },
      getItem(key: string) { return store.has(key) ? store.get(key)! : null },
      setItem(key: string, value: string) { store.set(key, value) },
      removeItem(key: string) { store.delete(key) },
      clear() { store.clear() },
    },
    configurable: true,
  })
  clearAllSignedInViews()
  return store
}

function dashboard(adminId: string, extras: Partial<AdminDashboardPayload> = {}): AdminDashboardPayload {
  return {
    admin: { id: adminId, email: 'admin@example.com', name: '管理員', role: 'admin' },
    overview: {
      studentCount: 2,
      coachCount: 1,
      pendingOrderCount: 4,
      approvedOrderCount: 3,
      unopenedPlanCount: 1,
      recentFeedbackCount: 1,
      productCount: 1,
      lowStockCount: 0,
      paymentAccountCount: 1,
      openAttendanceAnomalyCount: 2,
    },
    students: [{ id: 'student-1', name: 'SECRET_STUDENT', email: '', program: '', paymentStatus: '', paymentCourse: '', planEnabled: false, lastFeedbackAt: null, createdAt: '', bindings: [], boundCoachNames: '' }],
    coaches: [],
    orders: [{
      id: 'order-1',
      orderKind: 'course',
      orderNumber: 'NO-1',
      studentName: '學員甲',
      email: 'a@example.com',
      courseName: '週三班',
      courseSlug: 'wed',
      seasonId: 'season-1',
      seasonName: '這一季',
      amountText: 'NT$1000',
      transferLastFive: '12345',
      status: 'pending_review',
      submittedAt: '2026-12-01T00:00:00.000Z',
      notes: 'SECRET_NOTE',
      reviewNote: null,
      paymentReference: '',
      paymentChannelLabel: '',
      assignedAccount: 'SECRET_ACCOUNT',
      inventoryReserved: false,
      items: [],
      registrationDetails: [{ label: '病史', value: 'SECRET_DETAIL' }],
      studentType: 'new',
      attendanceAnomalies: [],
      openAttendanceAnomalyCount: 0,
    }],
    courseCapacity: [],
    courseSeasons: [],
    seasonSyncSources: [],
    products: [],
    paymentAccounts: [{ id: 'acct', label: 'A', account_name: '戶名', bank_name: '銀行', bank_code: '000', account_number: 'SECRET_NUMBER', active: true, weight: 1, last_assigned_at: null, created_at: '' }],
    siteContent: undefined as unknown as AdminDashboardPayload['siteContent'],
    courses: [],
    coachOptions: [],
    coachAccounts: [],
    coachPublicProfiles: [],
    details: 'ready',
    ...extras,
  }
}

test('a missing account snapshot still keeps this signed-in admin dashboard', () => {
  assert.equal(selectCachedAdminDashboard('admin-user', null, { admin: { id: 'admin-user' } })?.admin?.id, 'admin-user')
  assert.equal(selectCachedAdminDashboard('admin-user', { user: { id: 'admin-user', role: 'admin' } }, { admin: { id: 'admin-user' } })?.admin?.id, 'admin-user')
})

test('another person or a non-admin account cannot see the cached dashboard', () => {
  const cached = { admin: { id: 'admin-user' } }
  assert.equal(selectCachedAdminDashboard('other-user', null, cached), null)
  assert.equal(selectCachedAdminDashboard('admin-user', null, { admin: { id: 'someone-else' } }), null)
  assert.equal(selectCachedAdminDashboard('admin-user', { user: { id: 'admin-user', role: 'coach' } }, cached), null)
  assert.equal(selectCachedAdminDashboard('admin-user', { user: { id: 'admin-user', role: 'student' } }, cached), null)
  assert.equal(selectCachedAdminDashboard('admin-user', { user: { id: 'other-user', role: 'admin' } }, cached), null)
  assert.equal(selectCachedAdminDashboard('', null, cached), null)
})

test('the stored admin snapshot keeps the overview and drops lists, secrets, and registration details', () => {
  const snapshot = adminOverviewCacheSnapshot(dashboard('admin-user'))
  const encoded = JSON.stringify(snapshot)
  assert.equal(snapshot.details, 'pending')
  assert.equal(snapshot.overview.pendingOrderCount, 4)
  assert.equal(snapshot.orders[0]?.studentName, '學員甲')
  assert.equal(snapshot.orders[0]?.courseName, '週三班')
  assert.equal(snapshot.orders[0]?.studentType, 'new')
  assert.deepEqual(snapshot.students, [])
  assert.deepEqual(snapshot.paymentAccounts, [])
  assert.equal(encoded.includes('SECRET_STUDENT'), false)
  assert.equal(encoded.includes('SECRET_DETAIL'), false)
  assert.equal(encoded.includes('SECRET_NOTE'), false)
  assert.equal(encoded.includes('SECRET_ACCOUNT'), false)
  assert.equal(encoded.includes('SECRET_NUMBER'), false)
  assert.equal('siteContent' in JSON.parse(encoded), false)
})

test('an oversized overview keeps only a few pending rows so it can stay in session storage', () => {
  const orders = Array.from({ length: 12000 }, (_, index) => ({
    ...dashboard('admin-user').orders[0],
    id: `order-${index}`,
    studentName: `學員${'名'.repeat(30)}`,
    status: index < 3 ? 'pending_review' as const : 'approved' as const,
  }))
  const snapshot = adminOverviewCacheSnapshot(dashboard('admin-user', { orders }))
  assert.ok(snapshot.orders.length <= 8)
  assert.ok(snapshot.orders.every((order) => order.status === 'pending_review'))
  assert.ok(JSON.stringify(snapshot).length < 1_800_000)
})

test('reloading the tab still finds the admin snapshot when the account snapshot is missing', () => {
  const store = installStorage()
  writeAdminDashboardCache('admin-user', dashboard('admin-user'))
  const saved = [...store.entries()]
  clearAllSignedInViews()
  for (const [key, value] of saved) store.set(key, value)
  const cached = readCachedAdminDashboard('admin-user')
  assert.equal(cached?.admin.id, 'admin-user')
  assert.equal(cached?.details, 'pending')
  assert.equal(cached?.orders[0]?.courseName, '週三班')
  assert.equal(readCachedAdminDashboard('other-user'), null)
  clearAdminDashboardCache('admin-user')
  assert.equal(store.has('hy-view:admin-user:admin-dashboard'), false)
  assert.equal(store.has('hy-view:admin-user:admin-owner'), false)
})
