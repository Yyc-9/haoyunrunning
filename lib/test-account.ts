import 'server-only'

import { cookies } from 'next/headers'
import type { User } from '@supabase/supabase-js'
import { getCurrentCourseSeason } from '@/lib/course-seasons-server'
import { getManagedCourses } from '@/lib/managed-courses-server'
import { PREVIEW_ROLE_PROFILE_ID, previewRoleSandboxEnabled } from '@/lib/preview-role-sandbox'
import { supabaseAdmin } from '@/lib/supabase-server'

const PREVIEW_SANDBOX_COOKIE = 'yyc_role_sandbox'

export type IsolatedTestMode = 'student' | 'coach'

export type IsolatedTestAccount = {
  profileId: string
  email: string
  active: boolean
  currentMode: IsolatedTestMode
  assignedCourseSlug: string
  sandboxState: Record<string, unknown>
  /** 預覽沙盒只存在這個瀏覽器的 cookie，不回寫 internal_test_accounts。 */
  previewOnly?: boolean
}

type TestAccountRow = {
  profile_id: string
  email: string
  active: boolean
  current_mode: IsolatedTestMode
  assigned_course_slug: string
  sandbox_state: Record<string, unknown> | null
}

function normalizeEmail(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? ''
}

function fromRow(row: TestAccountRow): IsolatedTestAccount {
  return {
    profileId: row.profile_id,
    email: row.email,
    active: row.active,
    currentMode: row.current_mode,
    assignedCourseSlug: row.assigned_course_slug,
    sandboxState: row.sandbox_state ?? {},
  }
}

type PreviewSandbox = { mode: IsolatedTestMode; state: Record<string, unknown> }

async function readPreviewSandbox(): Promise<PreviewSandbox | null> {
  const raw = (await cookies()).get(PREVIEW_SANDBOX_COOKIE)?.value
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { mode?: unknown; state?: unknown }
    if (parsed.mode !== 'student' && parsed.mode !== 'coach') return null
    const state = parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state)
      ? parsed.state as Record<string, unknown>
      : {}
    return { mode: parsed.mode, state }
  } catch {
    return null
  }
}

async function writePreviewSandbox(value: PreviewSandbox) {
  const raw = JSON.stringify(value)
  if (raw.length > 3500) throw new Error('預覽沙盒已滿，這次沒有儲存。')
  ;(await cookies()).set(PREVIEW_SANDBOX_COOKIE, raw, {
    httpOnly: true,
    sameSite: 'lax',
    secure: true,
    path: '/',
    maxAge: 60 * 60 * 24 * 14,
  })
}

export async function getIsolatedTestAccount(user: Pick<User, 'id' | 'email'> | null | undefined) {
  if (!supabaseAdmin || !user || !normalizeEmail(user.email)) return null

  const { data: existing, error } = await supabaseAdmin
    .from('internal_test_accounts')
    .select('*')
    .eq('profile_id', user.id)
    .eq('email', normalizeEmail(user.email))
    .eq('active', true)
    .maybeSingle()
  if (error) throw error
  if (existing) return fromRow(existing as TestAccountRow)

  if (!previewRoleSandboxEnabled(process.env.VERCEL_ENV) || user.id !== PREVIEW_ROLE_PROFILE_ID) return null
  const { data: inactive, error: inactiveError } = await supabaseAdmin
    .from('internal_test_accounts')
    .select('*')
    .eq('profile_id', user.id)
    .eq('email', normalizeEmail(user.email))
    .maybeSingle()
  if (inactiveError) throw inactiveError
  if (!inactive) return null
  const saved = await readPreviewSandbox()
  const account = fromRow(inactive as TestAccountRow)
  return {
    ...account,
    active: true,
    currentMode: saved?.mode ?? account.currentMode,
    sandboxState: saved?.state ?? {},
    previewOnly: true,
  }
}

export async function setIsolatedTestMode(account: IsolatedTestAccount, mode: IsolatedTestMode) {
  if (account.previewOnly) {
    await writePreviewSandbox({ mode, state: account.sandboxState })
    return { ...account, currentMode: mode }
  }
  if (!supabaseAdmin) throw new Error('Supabase 尚未設定。')
  const { data, error } = await supabaseAdmin
    .from('internal_test_accounts')
    .update({ current_mode: mode, updated_at: new Date().toISOString() })
    .eq('profile_id', account.profileId)
    .eq('active', true)
    .select('*')
    .single()
  if (error || !data) throw error || new Error('切換測試身份失敗。')
  return fromRow(data as TestAccountRow)
}

export async function updateIsolatedTestState(
  account: IsolatedTestAccount,
  updater: (current: Record<string, unknown>) => Record<string, unknown>,
) {
  const nextState = updater(structuredClone(account.sandboxState))
  if (account.previewOnly) {
    await writePreviewSandbox({ mode: account.currentMode, state: nextState })
    return { ...account, sandboxState: nextState }
  }
  if (!supabaseAdmin) throw new Error('Supabase 尚未設定。')
  const { data, error } = await supabaseAdmin
    .from('internal_test_accounts')
    .update({ sandbox_state: nextState, updated_at: new Date().toISOString() })
    .eq('profile_id', account.profileId)
    .eq('active', true)
    .select('*')
    .single()
  if (error || !data) throw error || new Error('儲存測試資料失敗。')
  return fromRow(data as TestAccountRow)
}

export async function getIsolatedMondayCourse(account: IsolatedTestAccount) {
  const [season, courses] = await Promise.all([getCurrentCourseSeason(), getManagedCourses()])
  if (!season) return null
  const selected = courses.find((course) => course.slug === account.assignedCourseSlug)
    ?? courses.find((course) => course.weekday === '週一')
  if (!selected) return null
  const courseSeasonCourseId = season.courseOfferingIds[selected.slug]
  const billing = season.courseBillingConfigs[selected.slug]
  if (!courseSeasonCourseId || !billing?.sessionDates?.length) return null
  return {
    seasonId: season.id,
    seasonName: season.name,
    seasonCode: season.code,
    seasonEndsOn: season.endsOn,
    courseSeasonCourseId: `test-${courseSeasonCourseId}`,
    sourceCourseSeasonCourseId: courseSeasonCourseId,
    courseSlug: selected.slug,
    courseName: selected.name,
    weekday: selected.weekday,
    classTime: selected.classTime || selected.time || '',
    startTime: season.courseOverrides[selected.slug]?.startTime || '',
    location: selected.location,
    meetingPoint: selected.meetingPoint || '',
    sessionDates: billing.sessionDates,
    capacity: season.courseCapacities[selected.slug] ?? 40,
  }
}

export function isolatedTestStudentFixtures() {
  const now = new Date().toISOString()
  return [
    {
      id: 'test-binding-a', active: true, created_at: now,
      student: { id: 'test-student-a', name: '測試學員 A', email: 'student-a@invalid.test', program: '週一測試班', goal: '完成 10K', pb: '10K 55:00' },
      recentFeedback: [{ id: 'test-feedback-a', created_at: now, distance_km: 6, pace_text: '6:00/km', average_heart_rate: 145, rpe: 6, feeling: '這是隔離測試回饋，不是真實學員資料。', status: 'new' as const }],
    },
    {
      id: 'test-binding-b', active: true, created_at: now,
      student: { id: 'test-student-b', name: '測試學員 B', email: 'student-b@invalid.test', program: '週一測試班', goal: '半馬完賽', pb: '' },
      recentFeedback: [],
    },
  ]
}
