import type { AdminDashboardPayload, AdminOrder } from '@/app/admin/AdminDashboardClient'
import type { CourseSeason } from '@/lib/course-seasons'
import { defaultSiteContent } from '@/lib/site-content'
import { clearSignedInView, readSignedInView, signedInView, writeSignedInView } from '@/lib/signed-in-view-cache'

const SESSION_SAFE_CHARS = 1_200_000

type AccountSnapshot = { user?: { id?: string; role?: string } }

export function selectCachedAdminDashboard<T extends { admin?: { id?: string } }>(
  userId: string,
  account: AccountSnapshot | null,
  dashboard: T | null,
): T | null {
  if (!userId || !dashboard || dashboard.admin?.id !== userId) return null
  if (account && (account.user?.id !== userId || account.user.role !== 'admin')) return null
  return dashboard
}

function slimOrder(order: AdminOrder): AdminOrder {
  return {
    id: order.id,
    orderKind: order.orderKind,
    orderNumber: '',
    studentName: order.studentName,
    email: order.email,
    courseName: order.courseName,
    courseSlug: order.courseSlug,
    seasonId: order.seasonId,
    seasonName: order.seasonName,
    amountText: '',
    transferLastFive: '',
    status: order.status,
    submittedAt: order.submittedAt,
    notes: '',
    reviewNote: null,
    paymentReference: '',
    paymentChannelLabel: '',
    assignedAccount: '',
    inventoryReserved: false,
    items: [],
    registrationDetails: [],
    registrationChannel: order.registrationChannel ?? null,
    studentType: order.studentType ?? null,
    attendanceAnomalies: [],
    openAttendanceAnomalyCount: 0,
  }
}

function slimSeason(season: CourseSeason): CourseSeason {
  return {
    ...season,
    courseOverrides: {},
    courseBillingConfigs: {},
    courseOfferingIds: {},
  }
}

/** Session snapshot for the admin shell and season overview. Lists and site copy stay out so the entry can fit. */
export function adminOverviewCacheSnapshot(data: AdminDashboardPayload): AdminDashboardPayload {
  const snapshot: AdminDashboardPayload = {
    admin: data.admin,
    overview: data.overview,
    students: [],
    coaches: [],
    orders: data.orders.filter((order) => order.orderKind === 'course').map(slimOrder),
    courseCapacity: data.courseCapacity,
    courseSeasons: data.courseSeasons.map(slimSeason),
    seasonSyncSources: [],
    products: [],
    paymentAccounts: [],
    courses: [],
    coachOptions: [],
    coachAccounts: [],
    coachPublicProfiles: [],
    details: 'pending',
    siteContent: undefined as unknown as AdminDashboardPayload['siteContent'],
  }
  if (JSON.stringify(snapshot).length <= SESSION_SAFE_CHARS) return snapshot
  return {
    ...snapshot,
    orders: snapshot.orders.filter((order) => order.status === 'pending_review').slice(0, 8),
  }
}

export function hydrateAdminDashboard(cached: Partial<AdminDashboardPayload> & {
  admin: AdminDashboardPayload['admin']
  overview: AdminDashboardPayload['overview']
}): AdminDashboardPayload {
  const listsReady = cached.details === 'ready'
    || (cached.details !== 'pending' && Array.isArray(cached.students) && Boolean(cached.siteContent))
  return {
    admin: cached.admin,
    overview: cached.overview,
    students: cached.students ?? [],
    coaches: cached.coaches ?? [],
    orders: cached.orders ?? [],
    courseCapacity: cached.courseCapacity ?? [],
    courseSeasons: cached.courseSeasons ?? [],
    seasonSyncSources: cached.seasonSyncSources ?? [],
    products: cached.products ?? [],
    paymentAccounts: cached.paymentAccounts ?? [],
    siteContent: cached.siteContent ?? defaultSiteContent,
    courses: cached.courses ?? [],
    coachOptions: cached.coachOptions ?? [],
    coachAccounts: cached.coachAccounts ?? [],
    coachPublicProfiles: cached.coachPublicProfiles ?? [],
    details: listsReady ? 'ready' : 'pending',
  }
}

export function writeAdminDashboardCache(userId: string, data: AdminDashboardPayload) {
  if (!userId || data.admin?.id !== userId) return
  writeSignedInView(userId, signedInView.adminDashboard, adminOverviewCacheSnapshot(data))
  writeSignedInView(userId, signedInView.adminDashboardOwner, userId)
}

export function clearAdminDashboardCache(userId: string) {
  clearSignedInView(userId, signedInView.adminDashboard)
  clearSignedInView(userId, signedInView.adminDashboardOwner)
}

export function readCachedAdminDashboard(userId: string) {
  if (!userId) return null
  const account = readSignedInView<AccountSnapshot>(userId, signedInView.account)
  const cached = readSignedInView<AdminDashboardPayload>(userId, signedInView.adminDashboard)
  const selected = selectCachedAdminDashboard(userId, account, cached)
  if (!selected?.admin?.id || !selected.overview) return null
  return hydrateAdminDashboard(selected)
}
