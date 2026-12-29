import type { CourseSeason } from '@/lib/course-seasons'
import type { SiteContent } from '@/lib/site-content'
import type { AdminEditableProduct } from '@/lib/admin-products'
import type { PaymentOrderStatus } from '@/lib/payment'

export type AdminDashboardPayload = {
  admin: { id: string; email: string; name: string; role: string }
  overview: {
    studentCount: number
    coachCount: number
    pendingOrderCount: number
    approvedOrderCount: number
    unopenedPlanCount: number
    recentFeedbackCount: number
    productCount: number
    lowStockCount: number
    paymentAccountCount: number
    openAttendanceAnomalyCount?: number
  }
  students: AdminStudent[]
  coaches: AdminCoach[]
  orders: AdminOrder[]
  courseCapacity: CourseCapacityRow[]
  courseSeasons: CourseSeason[]
  seasonSyncSources: CourseSeasonSyncSource[]
  products: AdminProduct[]
  paymentAccounts: PaymentAccount[]
  siteContent: SiteContent
  courses: AdminCourseSummary[]
  coachOptions: Array<{ id: string; name: string; email: string }>
  coachAccounts: AdminCoachAccount[]
  coachPublicProfiles: Array<{ coachKey: string; displayName: string; ownerProfileId: string | null; verificationEmail: string }>
  details?: 'pending' | 'ready'
}

export type AdminCoachAccount = {
  id: string
  coachKey: string
  name: string
  email: string
  profileId: string | null
  role: 'student' | 'coach' | 'admin' | null
  status: 'pending' | 'enabled' | 'disabled'
  registered: boolean | null
  emailConfirmed: boolean | null
  boundStudentCount: number
  courses: string
  publicProfileName: string
  publicCoachKey: string
  createdAt: string
  updatedAt: string
  enabledAt: string | null
  disabledAt: string | null
}

export type CourseCapacityRow = {
  slug: string
  name: string
  seasonId: string
  seasonName: string
  capacity: number
  registeredCount: number
  paidCount: number
  pendingTransferCount: number
  pendingReviewCount: number
  remaining: number
}

export type CourseSeasonSyncSource = {
  id: string
  seasonId: string
  provider: 'google_sheets'
  spreadsheetId: string
  sourceUrl: string
  active: boolean
  lastSyncedAt: string | null
  lastResult: Record<string, unknown>
  lastError: string
  updatedAt: string
}

export type AdminCourseSummary = {
  slug: string
  name: string
  weekday: string
  location: string
  period: string
  classTime: string
  meetingPoint: string
  feeNote: string
  campaignLabel: string
  slogan: string
  targetAudience: string
  focus: string
  benefits: string[]
  trainingItems: string[]
  suitableFor: string[]
  enrollmentNote: string
  signupUrl: string
  coachKeys: string[]
}

export type AdminStudent = {
  id: string
  name: string
  email: string
  program: string
  paymentStatus: string
  paymentCourse: string
  planEnabled: boolean
  lastFeedbackAt: string | null
  createdAt: string
  bindings: Array<{ id: string; coachId: string; coachName: string; coachEmail: string }>
  boundCoachNames: string
}

export type AdminCoach = {
  id: string
  name: string
  email: string
  role: 'coach' | 'admin'
  coachEnabled: boolean
  boundStudentCount: number
  courses: string
  publicCoachKey: string
  publicProfileName: string
  createdAt: string
}

export type AdminOrder = {
  id: string
  orderKind: 'course' | 'shop'
  orderNumber: string
  studentName: string
  email: string
  courseName: string
  courseSlug: string
  seasonId: string
  seasonName: string
  amountText: string
  transferLastFive: string
  status: PaymentOrderStatus
  submittedAt: string
  notes: string
  reviewNote: string | null
  paymentReference: string
  paymentChannelLabel: string
  assignedAccount: string
  inventoryReserved: boolean
  items: string[]
  registrationDetails: Array<{ label: string; value: string }>
  registrationChannel?: string | null
  studentType?: 'new' | 'returning' | null
  attendanceAnomalies: Array<{
    attendanceId: string
    sessionDate: string
    billingStartSessionDate: string
    status: 'open' | 'resolved'
    outcome: '' | 'supplement_paid' | 'waived'
    resolutionNote: string
    resolvedAt: string | null
    markedAt: string
  }>
  openAttendanceAnomalyCount: number
}

export type AdminProduct = AdminEditableProduct

export type PaymentAccount = {
  id: string
  label: string
  account_name: string
  bank_name: string
  bank_code: string
  account_number: string
  active: boolean
  weight: number
  last_assigned_at: string | null
  created_at: string
}

