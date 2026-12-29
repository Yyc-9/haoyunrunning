import { NextRequest, NextResponse } from 'next/server'
import { getAdminProfile } from '@/lib/admin-auth'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { type CoachPublicProfile } from '@/lib/coach-profiles'
import { type CourseSeasonStatus } from '@/lib/course-seasons'
import { isSafePublicUrl } from '@/lib/site-content'

export type PaymentOrderStatus = 'pending_transfer' | 'pending_review' | 'approved' | 'rejected'

export const paymentOrderStatuses = new Set<string>(['pending_transfer', 'pending_review', 'approved', 'rejected'])

export type ProfileRow = {
  id: string
  role: 'student' | 'coach' | 'admin'
  name: string
  email: string
  program: string | null
  goal: string | null
  pb: string | null
  created_at: string
}

export type CoachStudentRow = {
  id: string
  coach_id: string
  student_id: string
  active: boolean
  created_at: string
}

export type SignupLeadRow = {
  id: string
  source: string
  name: string
  email: string
  phone: string
  preferred_course: string
  course_slug: string
  season_id: string | null
  course_season_course_id: string | null
  course_capacity: number
  registration_identity: string | null
  registration_status: 'active' | 'cancelled' | 'duplicate'
  enrollment_timing: string | null
  calculated_amount: number | null
  pricing_snapshot: Record<string, unknown> | null
  price_locked_until: string | null
  billing_start_session_date: string | null
  prior_attendance_claimed: boolean
  attendance_verification_status: string | null
  amount_text: string
  transfer_last_five: string
  status: string
  notes: string
  running_experience: string
  goal: string
  payload: Record<string, unknown> | null
  review_note: string | null
  created_at: string
  payment_submitted_at: string | null
}

export type CourseAttendanceRow = {
  id: string
  enrollment_id: string
  course_season_course_id: string
  session_date: string
  status: 'present' | 'absent' | 'excused' | 'makeup'
  note: string
  marked_at: string
}

export type CourseAttendanceDeductionRow = {
  enrollment_id: string
  session_date: string
  deducted_by: string
  deducted_at: string
}

export type CourseSessionCancellationRow = {
  course_season_course_id: string
  session_date: string
}

export type CourseAttendanceResolutionRow = {
  attendance_id: string
  enrollment_id: string
  outcome: 'supplement_paid' | 'waived'
  note: string
  resolved_at: string
}

export function payloadText(payload: Record<string, unknown> | null, key: string) {
  const value = payload?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

export function storedStudentType(order: { registration_identity?: string | null; payload?: Record<string, unknown> | null }) {
  const identity = (typeof order.registration_identity === 'string' ? order.registration_identity.trim() : '') || payloadText(order.payload ?? null, 'studentType')
  return identity === 'new' || identity === 'returning' ? identity : null
}

export function recordText(value: Record<string, unknown> | null, key: string) {
  const item = value?.[key]
  return typeof item === 'string' ? item.trim() : ''
}

export function recordNumber(value: Record<string, unknown> | null, key: string) {
  const item = Number(value?.[key])
  return Number.isFinite(item) ? item : null
}

export function normalizeCoachList(value: unknown) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => cleanText(item).slice(0, 180))
    .filter(Boolean)
    .slice(0, 20)
}

export function normalizeCoachFocus(value: unknown, fallback: number) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? Math.max(0, Math.min(100, Math.round(numeric))) : fallback
}

export function normalizeAdminCoachProfile(value: unknown) {
  const source = value && typeof value === 'object' ? value as Partial<CoachPublicProfile> : {}
  const avatarUrl = cleanText(source.avatarUrl).slice(0, 2000)
  const fullBodyImageUrl = cleanText(source.fullBodyImageUrl).slice(0, 2000)
  if ((avatarUrl && !isSafePublicUrl(avatarUrl)) || (fullBodyImageUrl && !isSafePublicUrl(fullBodyImageUrl))) {
    return null
  }

  const displayName = cleanText(source.displayName).slice(0, 120)
  if (!displayName) return null

  return {
    display_name: displayName,
    nickname: cleanText(source.nickname).slice(0, 80),
    role_title: cleanText(source.role).slice(0, 180),
    bio: cleanText(source.bio).slice(0, 1600),
    avatar_url: avatarUrl,
    full_body_image_url: fullBodyImageUrl || avatarUrl,
    avatar_focus_x: normalizeCoachFocus(source.avatarFocusX, 50),
    avatar_focus_y: normalizeCoachFocus(source.avatarFocusY, 18),
    full_body_focus_x: normalizeCoachFocus(source.fullBodyFocusX, 50),
    full_body_focus_y: normalizeCoachFocus(source.fullBodyFocusY, 10),
    specialties: normalizeCoachList(source.specialties),
    style: cleanText(source.style).slice(0, 1000),
    achievements: normalizeCoachList(source.achievements),
    certifications: normalizeCoachList(source.certifications),
    profile_initialized: true,
    published: source.published !== false,
  }
}

export type ShopOrderRow = {
  id: string
  order_number: string
  customer_name: string
  contact: string
  email: string | null
  fulfillment_note: string | null
  item_count: number
  status: string
  transfer_last_five: string | null
  payment_submitted_at: string | null
  reviewed_at: string | null
  review_note: string | null
  subtotal: number | null
  total_amount: number | null
  payment_reference: string | null
  payment_account_id: string | null
  payment_account_label: string | null
  inventory_reserved: boolean | null
  invoice_delivery: string | null
  invoice_detail: string | null
  tax_invoice_info: string | null
  created_at: string
}

export type ShopOrderItemRow = {
  order_id: string
  product_id: string
  name: string
  quantity: number
  price: number
  variant_id: string | null
  size: string | null
  selected_specifications?: unknown
}

export type PaymentAccountRow = {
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
  updated_at: string
}

export type CoachAccountAllowlistRow = {
  id: string
  coach_key: string
  email: string
  status: 'pending' | 'enabled' | 'disabled'
  profile_id: string | null
  created_at: string
  updated_at: string
  enabled_at: string | null
  disabled_at: string | null
}

export type CourseSeasonSyncSourceRow = {
  id: string
  season_id: string
  provider: 'google_sheets'
  external_id: string
  source_url: string
  active: boolean
  last_synced_at: string | null
  last_result: Record<string, unknown> | null
  last_error: string
  updated_at: string
}

export type AdminPatchBody =
  | { action?: 'restore_course_season'; seasonId?: string; reason?: string }
  | { action?: 'create_coach_account'; name?: string; kind?: 'coach' | 'assistant'; verificationEmail?: string }
  | { action?: 'register_coach_account'; coachKey?: string; verificationEmail?: string; note?: string }
  | { action?: 'set_coach_account_status'; allowlistId?: string; enabled?: boolean; reason?: string }
  | { action?: 'link_coach_public_profile'; userId?: string; coachKey?: string }
  | { action?: 'set_coach_role'; userId?: string; enabled?: boolean }
  | { action?: 'create_coach_invite'; coachKey?: string; verificationEmail?: string }
  | { action?: 'review_order'; orderId?: string; orderKind?: 'course' | 'shop'; status?: PaymentOrderStatus; reviewNote?: string; confirmReceipt?: boolean }
  | { action?: 'resolve_attendance_anomaly'; attendanceId?: string; outcome?: 'supplement_paid' | 'waived' | 'reopen'; resolutionNote?: string }
  | { action?: 'delete_order'; orderId?: string; orderKind?: 'course' | 'shop' }
  | { action?: 'bind_student'; studentId?: string; coachId?: string }
  | { action?: 'unbind_student'; bindingId?: string }
  | { action?: 'update_product'; productId?: string; name?: string; category?: string; stockQuantity?: number; stockBySize?: Record<string, number> | null; isPreorder?: boolean; price?: number; active?: boolean; image?: string; video?: string; tags?: string; sizes?: string; variants?: Array<{ id?: string; name?: string; image?: string; detailImages?: string[] }>; summary?: string; description?: string; gallery?: string[]; highlights?: string; specifications?: Array<{ label?: string; value?: string }>; usageNotes?: string; externalUrl?: string }
  | { action?: 'create_product'; name?: string; category?: string; stockQuantity?: number; stockBySize?: Record<string, number> | null; isPreorder?: boolean; price?: number; active?: boolean; image?: string; video?: string; tags?: string; sizes?: string; variants?: Array<{ id?: string; name?: string; image?: string; detailImages?: string[] }>; summary?: string; description?: string; gallery?: string[]; highlights?: string; specifications?: Array<{ label?: string; value?: string }>; usageNotes?: string; externalUrl?: string }
  | { action?: 'delete_product'; productId?: string }
  | { action?: 'save_site_content'; section?: string; value?: unknown }
  | { action?: 'save_site_contents'; entries?: Array<{ section?: string; value?: unknown }> }
  | { action?: 'save_coach_public_profile'; coachKey?: string; value?: unknown }
  | { action?: 'save_season_course'; seasonId?: string; courseSlug?: string; value?: unknown; capacity?: number; billingConfig?: unknown }
  | { action?: 'save_course_display_order'; seasonId?: string; orders?: Array<{ courseSlug?: string; displayOrder?: number }> }
  | { action?: 'create_season_course'; seasonId?: string; templateSlug?: string; name?: string }
  | { action?: 'duplicate_season_course'; seasonId?: string; courseSlug?: string }
  | { action?: 'delete_season_course'; seasonId?: string; courseSlug?: string }
  | { action?: 'create_next_course_season'; sourceSeasonId?: string }
  | { action?: 'delete_course_season'; seasonId?: string }
  | { action?: 'activate_course_season'; seasonId?: string }
  | { action?: 'update_course_season_status'; seasonId?: string; status?: CourseSeasonStatus }
  | { action?: 'create_payment_account'; label?: string; accountName?: string; bankName?: string; bankCode?: string; accountNumber?: string; weight?: number }
  | { action?: 'toggle_payment_account'; accountId?: string; active?: boolean }

export const noStoreHeaders = {
  'Cache-Control': 'no-store',
}

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...noStoreHeaders,
      ...(init?.headers ?? {}),
    },
  })
}

export function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeEmail(value: unknown) {
  return cleanText(value).toLowerCase()
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export type AuthUserSummary = {
  id: string
  email?: string | null
  email_confirmed_at?: string | null
}

export type AuthUserLookup = {
  user: AuthUserSummary | null
  error: string | null
}

export async function listAuthUsers() {
  if (!supabaseAdmin) return { users: [] as AuthUserSummary[], error: 'Supabase 尚未設定。' }
  const users: AuthUserSummary[] = []
  const perPage = 1000
  for (let page = 1; page <= 100; page += 1) {
    const result = await supabaseAdmin.auth.admin.listUsers({ page, perPage })
    if (result.error) return { users: [], error: result.error.message || '無法讀取登入帳號。' }
    const pageUsers = result.data?.users ?? []
    users.push(...pageUsers.map((user) => ({
      id: user.id,
      email: user.email,
      email_confirmed_at: user.email_confirmed_at,
    })))
    if (pageUsers.length < perPage) return { users, error: null }
  }
  return { users: [], error: '登入帳號數量超過單次管理範圍，請稍後再試。' }
}

export async function findAuthUserByEmail(email: string): Promise<AuthUserLookup> {
  const result = await listAuthUsers()
  if (result.error) {
    console.warn('[admin] Unable to read auth users for coach account action.', result.error)
    return { user: null, error: result.error }
  }
  return {
    user: result.users.find((user) => normalizeEmail(user.email) === email) ?? null,
    error: null,
  }
}

export function coachAccountActionError(error: { code?: string | null; message?: string | null } | null | undefined) {
  const message = error?.message || ''
  const known = [
    'admin_required',
    'allowlist_missing',
    'allowlist_disabled',
    'email_mismatch',
    'email_unverified',
    'profile_missing',
    'identity_collision',
    'identity_owned',
    'email_conflict',
    'admin_protected',
  ].find((key) => message.includes(key))
  if (error?.code === 'PGRST202' || error?.code === '42P01') {
    return { status: 503, error: '教練帳號資料庫功能尚未更新，請先套用管理員審閱的 SQL。' }
  }
  if (known === 'admin_required') return { status: 403, error: '目前帳號沒有管理員權限。' }
  if (known === 'allowlist_missing') return { status: 404, error: '找不到這筆教練帳號登記。' }
  if (known === 'allowlist_disabled') return { status: 409, error: '這筆教練帳號已明確停用，請先由管理員重新啟用。' }
  if (known === 'email_unverified') return { status: 409, error: '此信箱尚未完成驗證，完成驗證後才能啟用教練帳號。' }
  if (known === 'email_mismatch') return { status: 409, error: '登入信箱與管理員登記不一致。' }
  if (known === 'profile_missing') return { status: 409, error: '找不到要啟用的帳號資料。' }
  if (known === 'admin_protected') return { status: 409, error: '管理員帳號保留管理員權限，不能用教練停用操作。' }
  if (['identity_collision', 'identity_owned', 'email_conflict'].includes(known || '')) {
    return { status: 409, error: '教練信箱或公開身份已連結其他帳號，未套用這次變更。' }
  }
  return { status: 500, error: message || '教練帳號操作失敗。' }
}

export function commaSeparated(value: unknown) {
  return cleanText(value)
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20)
}

export function lineSeparated(value: unknown) {
  return cleanText(value)
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 30)
}

export function cleanSpecifications(value: unknown) {
  if (!Array.isArray(value)) return []

  return value.slice(0, 30).flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as { label?: unknown; value?: unknown }
    const label = cleanText(row.label).slice(0, 80)
    const specificationValue = cleanText(row.value).slice(0, 300)
    return label && specificationValue ? [{ label, value: specificationValue }] : []
  })
}

export function cleanGallery(value: unknown) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => cleanText(item))
    .filter((item) => item && isSafePublicUrl(item) && isSafeProductMedia(item))
    .slice(0, 12)
}

export function cleanProductVariants(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.slice(0, 20).flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as { id?: unknown; name?: unknown; image?: unknown; detailImages?: unknown }
    const id = cleanText(row.id).slice(0, 100)
    const name = cleanText(row.name).slice(0, 100)
    const image = cleanText(row.image)
    const rawDetailImages = Array.isArray(row.detailImages) ? row.detailImages : []
    const detailImages = cleanGallery(rawDetailImages)
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || !name || !image || !isSafePublicUrl(image) || !isSafeProductMedia(image) || detailImages.length !== rawDetailImages.length) return []
    return [{ id, name, image, detailImages }]
  })
}

export function isSafeProductMedia(value: string) {
  if (value.startsWith('/') && !value.startsWith('//')) return true

  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname.endsWith('.supabase.co') &&
      url.pathname.startsWith('/storage/v1/object/public/site-media/products/')
    )
  } catch {
    return false
  }
}

export function isPaymentOrderStatus(value: string): value is PaymentOrderStatus {
  return paymentOrderStatuses.has(value)
}

export function isOptionalSchemaError(error: { code?: string; message?: string } | null) {
  if (!error) return false

  return (
    error.code === '42P01' ||
    error.code === '42703' ||
    /schema cache|does not exist|column .* does not exist/i.test(error.message ?? '')
  )
}

export function formatAmount(value: number | null | undefined) {
  if (!value) return '待確認'
  return `NT$${(value / 100).toFixed(0)}`
}

export async function requireAdmin(request: NextRequest) {
  if (!supabaseAdmin) {
    return { error: json({ error: 'Supabase 尚未設定。' }, { status: 500 }) }
  }

  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) {
    return { error: json({ error: '請先登入管理員帳號。' }, { status: 401 }) }
  }

  const adminProfile = await getAdminProfile(user)
  if (!adminProfile) {
    return { error: json({ error: '目前帳號沒有管理員權限。' }, { status: 403 }) }
  }

  return { user, adminProfile }
}

export function firstByKey<T extends Record<string, unknown>>(rows: T[], key: keyof T) {
  const map = new Map<string, T>()
  rows.forEach((row) => {
    const value = row[key]
    if (typeof value === 'string' && value && !map.has(value)) {
      map.set(value, row)
    }
  })
  return map
}

export async function countExact(
  query: PromiseLike<{ count: number | null; error: { message?: string; code?: string } | null }>,
  optional = false,
) {
  const result = await query
  if (result.error) {
    if (optional && isOptionalSchemaError(result.error)) return 0
    throw new Error(result.error.message || '讀取管理員後台失敗。')
  }
  return result.count ?? 0
}
