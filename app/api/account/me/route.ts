import { NextRequest, NextResponse } from 'next/server'
import { resolveAccountRole } from '@/lib/admin-auth'
import { getAuthedUser, isRevokedDeviceSession, supabaseAdmin } from '@/lib/supabase-server'
import { getIsolatedTestAccount, updateIsolatedTestState } from '@/lib/test-account'
import { normalizeProfileGender } from '@/lib/profile-gender'

const noStoreHeaders = {
  'Cache-Control': 'no-store',
}

type AccountUpdateBody = {
  gender?: string
  name?: string
  phone?: string
  pb?: string
  nickname?: string
  bio?: string
  city?: string
  runningSince?: string
  favoriteDistance?: string
  targetEvent?: string
  instagram?: string
  facebook?: string
  goal?: string
  invoiceType?: string
  invoiceCarrier?: string
  taxId?: string
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

async function getAchievementCollection(profileId: string) {
  if (!supabaseAdmin) return []

  const [badgesResult, earnedResult] = await Promise.all([
    supabaseAdmin
      .from('achievement_badges')
      .select('id, slug, name, description, unlock_hint, icon, category, rarity, display_order')
      .eq('active', true)
      .order('display_order', { ascending: true }),
    supabaseAdmin
      .from('profile_achievements')
      .select('badge_id, reason, awarded_at')
      .eq('profile_id', profileId),
  ])

  if (badgesResult.error) throw badgesResult.error
  if (earnedResult.error) throw earnedResult.error

  const earnedByBadge = new Map((earnedResult.data ?? []).map((item) => [item.badge_id, item]))
  return (badgesResult.data ?? []).map((badge) => {
    const earned = earnedByBadge.get(badge.id)
    return {
      slug: badge.slug,
      name: badge.name,
      description: badge.description,
      unlockHint: badge.unlock_hint,
      icon: badge.icon,
      category: badge.category,
      rarity: badge.rarity,
      earned: Boolean(earned),
      reason: earned?.reason ?? '',
      awardedAt: earned?.awarded_at ?? null,
    }
  })
}

type CoachAccountState = {
  status: 'pending' | 'pending_email' | 'enabled' | 'disabled' | 'conflict'
  coachKey: string
  coachName: string
  message?: string
}

type CoachAllowlistRow = {
  id: string
  coach_key: string
  email: string
  status: 'pending' | 'enabled' | 'disabled'
  profile_id: string | null
}

function isOptionalCoachSchemaError(error: { code?: string | null; message?: string | null } | null) {
  return Boolean(error && ['42P01', 'PGRST202', 'PGRST205', 'PGRST204'].includes(error.code || ''))
}

function coachStateFromError(error: { code?: string | null; message?: string | null }, fallback: CoachAllowlistRow): CoachAccountState | null {
  if (isOptionalCoachSchemaError(error)) return null
  const message = error.message || ''
  if (message.includes('allowlist_disabled')) {
    return { status: 'disabled', coachKey: fallback.coach_key, coachName: fallback.coach_key, message: '此教練帳號已由管理員停用。' }
  }
  if (['identity_collision', 'identity_owned', 'email_conflict', 'email_mismatch'].some((key) => message.includes(key))) {
    return { status: 'conflict', coachKey: fallback.coach_key, coachName: fallback.coach_key, message: '教練身份或登入信箱與其他帳號衝突，請聯絡管理員處理。' }
  }
  throw error
}

async function syncCoachAccount(user: Awaited<ReturnType<typeof getAuthedUser>>): Promise<CoachAccountState | null> {
  if (!supabaseAdmin || !user) return null
  const email = (user.email ?? '').trim().toLowerCase()
  if (!email) return null

  const { data: allowlist, error: allowlistError } = await supabaseAdmin
    .from('coach_account_allowlist')
    .select('id, coach_key, email, status, profile_id')
    .eq('email', email)
    .maybeSingle()
  if (allowlistError) {
    if (isOptionalCoachSchemaError(allowlistError)) return null
    throw allowlistError
  }
  if (!allowlist) return null

  const row = allowlist as CoachAllowlistRow
  const { data: publicProfile, error: publicProfileError } = await supabaseAdmin
    .from('coach_public_profiles')
    .select('display_name')
    .eq('coach_key', row.coach_key)
    .maybeSingle()
  if (publicProfileError) throw publicProfileError
  const coachName = publicProfile?.display_name || row.coach_key
  const base = { coachKey: row.coach_key, coachName }
  if (row.status === 'disabled') return { ...base, status: 'disabled', message: '此教練帳號已由管理員停用。' }
  if (!user.email_confirmed_at) {
    return { ...base, status: 'pending_email', message: '請先完成登記信箱驗證，驗證後重新登入即可啟用教練帳號。' }
  }

  const { data: activation, error: activationError } = await supabaseAdmin.rpc('activate_coach_allowlist', {
    p_allowlist_id: row.id,
    p_profile_id: user.id,
    p_login_email: email,
    p_email_confirmed: true,
    p_actor_id: user.id,
    p_reason: 'verified_login',
  })
  if (activationError) {
    const state = coachStateFromError(activationError, row)
    if (state) return { ...state, coachName }
    return null
  }
  if (activation?.status === 'enabled') return { ...base, status: 'enabled' }
  return { ...base, status: 'pending', message: '教練帳號已登記，完成驗證後即可啟用。' }
}

async function safeSyncCoachAccount(user: Awaited<ReturnType<typeof getAuthedUser>>) {
  try {
    return await syncCoachAccount(user)
  } catch (error) {
    console.error('[account] Coach account synchronization skipped.', error)
    return null
  }
}

async function accountResponse(profile: Record<string, unknown>, coachAccount: CoachAccountState | null = null) {
  if (!supabaseAdmin) return NextResponse.json({ profile, achievements: [], coachAccount }, { headers: noStoreHeaders })

  const [testAccount, achievements, billingResult] = await Promise.all([
    getIsolatedTestAccount({
      id: String(profile.id),
      email: typeof profile.email === 'string' ? profile.email : '',
    }),
    getAchievementCollection(String(profile.id)),
    supabaseAdmin
      .from('profile_billing_preferences')
      .select('invoice_type, invoice_carrier, tax_id')
      .eq('profile_id', String(profile.id))
      .maybeSingle(),
  ])

  if (billingResult.error) throw billingResult.error

  return NextResponse.json({
    profile: {
      ...profile,
      ...(testAccount ? {
        ...(testAccount.previewOnly ? {} : { role: testAccount.currentMode }),
        test_account: {
          enabled: true,
          mode: testAccount.currentMode,
          assigned_course_slug: testAccount.assignedCourseSlug,
        },
      } : {}),
      facebook: typeof profile.facebook === 'string' ? profile.facebook : '',
      invoice_type: billingResult.data?.invoice_type ?? 'none',
      invoice_carrier: billingResult.data?.invoice_carrier ?? '',
      tax_id: billingResult.data?.tax_id ?? '',
    },
    achievements,
    coachAccount,
  }, { headers: noStoreHeaders })
}

async function ensurePreferredCoachBinding(user: Awaited<ReturnType<typeof getAuthedUser>>) {
  if (!supabaseAdmin || !user) return null
  // Metadata must not grant course membership; the paid-enrollment view does.
  return null as { message: string } | null
}

async function unauthorizedResponse(request: NextRequest) {
  const revoked = await isRevokedDeviceSession(request.headers.get('authorization'))
  return NextResponse.json(
    revoked
      ? { error: '此帳號已在其他裝置登入，目前裝置已登出。', code: 'SESSION_REVOKED' }
      : { error: '請先登入。' },
    { status: 401, headers: noStoreHeaders }
  )
}

export async function GET(request: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500 })
  }

  const user = await getAuthedUser(
    request.headers.get('authorization'),
    request.headers.get('user-agent') ?? ''
  )
  if (!user) {
    return unauthorizedResponse(request)
  }

  const { data: existingProfile, error: selectError } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (selectError) {
    return NextResponse.json({ error: selectError.message }, { status: 500 })
  }

  if (existingProfile) {
    const coachBindingError = await ensurePreferredCoachBinding(user)
    if (coachBindingError) {
      return NextResponse.json({ error: coachBindingError.message }, { status: 500 })
    }

    const nextEmail = (user.email ?? existingProfile.email ?? '').trim().toLowerCase()
    let responseProfile = existingProfile
    if (nextEmail && nextEmail !== existingProfile.email) {
      const { data: updatedProfile, error: updateError } = await supabaseAdmin
        .from('profiles')
        .update({
          email: nextEmail,
        })
        .eq('id', user.id)
        .select('*')
        .single()

      if (updateError || !updatedProfile) {
        return NextResponse.json({ error: updateError?.message || '更新帳號資料失敗。' }, { status: 500 })
      }
      responseProfile = updatedProfile
    }

    const coachAccount = await safeSyncCoachAccount(user)
    if (coachAccount?.status === 'enabled') {
      const { data: refreshedProfile, error: refreshedProfileError } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()
      if (refreshedProfileError || !refreshedProfile) {
        return NextResponse.json({ error: refreshedProfileError?.message || '讀取教練帳號狀態失敗。' }, { status: 500 })
      }
      responseProfile = refreshedProfile
    }

    try {
      const resolved = await resolveAccountRole(user)
      if (!resolved) throw new Error('Profile missing')
      return accountResponse({ ...responseProfile, role: resolved.role, gender: normalizeProfileGender(user.user_metadata?.gender) }, coachAccount)
    } catch {
      return NextResponse.json({ error: '無法確認帳號權限，請稍後重試。' }, { status: 503 })
    }
  }

  const email = (user.email ?? '').trim().toLowerCase()
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .insert({
      id: user.id,
      email,
      name:
        (user.user_metadata?.name as string | undefined) ||
        user.email?.split('@')[0] ||
        '好運跑者',
      phone: (user.user_metadata?.phone as string | undefined) ?? '',
      pb: (user.user_metadata?.pb as string | undefined) ?? '',
      role: 'student',
    })
    .select('*')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const coachBindingError = await ensurePreferredCoachBinding(user)
  if (coachBindingError) {
    return NextResponse.json({ error: coachBindingError.message }, { status: 500 })
  }

  const coachAccount = await safeSyncCoachAccount(user)
  let responseProfile = profile
  if (coachAccount?.status === 'enabled') {
    const { data: refreshedProfile, error: refreshedProfileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
    if (refreshedProfileError || !refreshedProfile) {
      return NextResponse.json({ error: refreshedProfileError?.message || '讀取教練帳號狀態失敗。' }, { status: 500 })
    }
    responseProfile = refreshedProfile
  }

  try {
    const resolved = await resolveAccountRole(user)
    if (!resolved) throw new Error('Profile missing')
    return accountResponse({ ...responseProfile, role: resolved.role, gender: normalizeProfileGender(user.user_metadata?.gender) }, coachAccount)
  } catch {
    return NextResponse.json({ error: '無法確認帳號權限，請稍後重試。' }, { status: 503 })
  }
}

export async function PATCH(request: NextRequest) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500 })
  }

  const user = await getAuthedUser(
    request.headers.get('authorization'),
    request.headers.get('user-agent') ?? ''
  )
  if (!user) {
    return unauthorizedResponse(request)
  }

  const body = (await request.json().catch(() => ({}))) as AccountUpdateBody
  if (body.gender !== undefined && !['', 'male', 'female', 'other'].includes(body.gender)) {
    return NextResponse.json({ error: '性別選項無效。' }, { status: 400 })
  }
  const gender = body.gender === undefined ? normalizeProfileGender(user.user_metadata?.gender) : normalizeProfileGender(body.gender)
  const nextName = cleanText(body.name, 120)
  const nickname = cleanText(body.nickname, 80)
  const city = cleanText(body.city, 80)
  const favoriteDistance = cleanText(body.favoriteDistance, 80)
  const invoiceType = cleanText(body.invoiceType, 20) || 'none'
  const invoiceCarrier = cleanText(body.invoiceCarrier, 20).toUpperCase()
  const taxId = cleanText(body.taxId, 20)

  if (!nextName) {
    return NextResponse.json({ error: '請填寫姓名。' }, { status: 400 })
  }

  if (!['none', 'carrier', 'tax_id'].includes(invoiceType)) {
    return NextResponse.json({ error: '發票選項無效。' }, { status: 400 })
  }

  if (invoiceType === 'carrier' && !/^\/[0-9A-Z.+-]{7}$/.test(invoiceCarrier)) {
    return NextResponse.json({ error: '手機條碼載具格式應為「/」加 7 位英數字。' }, { status: 400 })
  }

  if (invoiceType === 'tax_id' && !/^\d{8}$/.test(taxId)) {
    return NextResponse.json({ error: '統一編號必須是 8 位數字。' }, { status: 400 })
  }

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .update({
      name: nextName,
      phone: cleanText(body.phone, 80),
      pb: cleanText(body.pb, 120),
      nickname,
      bio: cleanText(body.bio, 600),
      city,
      running_since: cleanText(body.runningSince, 40),
      favorite_distance: favoriteDistance,
      target_event: cleanText(body.targetEvent, 160),
      instagram: cleanText(body.instagram, 120).replace(/^@/, ''),
      facebook: cleanText(body.facebook, 240),
      goal: cleanText(body.goal, 300),
      email: user.email ?? '',
    })
    .eq('id', user.id)
    .select('*')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const { error: billingError } = await supabaseAdmin
    .from('profile_billing_preferences')
    .upsert({
      profile_id: user.id,
      invoice_type: invoiceType,
      invoice_carrier: invoiceType === 'carrier' ? invoiceCarrier : '',
      tax_id: invoiceType === 'tax_id' ? taxId : '',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'profile_id' })

  if (billingError) {
    return NextResponse.json({ error: billingError.message }, { status: 500 })
  }

  const { error: metadataError } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...(user.user_metadata ?? {}),
      name: nextName,
      gender,
    },
  })
  if (metadataError) return NextResponse.json({ error: '部分資料已儲存，但性別資料儲存失敗，請重試。' }, { status: 500 })

  if (nickname && city && favoriteDistance) {
    const previewAccount = await getIsolatedTestAccount(user)
    if (previewAccount?.previewOnly) {
      await updateIsolatedTestState(previewAccount, (state) => ({
        ...state,
        sandboxMedals: [...new Set([...(Array.isArray(state.sandboxMedals) ? state.sandboxMedals as string[] : []), 'runner-profile'])],
      }))
    } else {
      const { data: profileBadge } = await supabaseAdmin
        .from('achievement_badges')
        .select('id')
        .eq('slug', 'runner-profile')
        .eq('active', true)
        .maybeSingle()

      if (profileBadge) {
        await supabaseAdmin.from('profile_achievements').upsert(
          {
            profile_id: user.id,
            badge_id: profileBadge.id,
            reason: '完成個人跑者資料',
          },
          { onConflict: 'profile_id,badge_id', ignoreDuplicates: true }
        )
      }
    }
  }

  const coachAccount = await safeSyncCoachAccount(user)
  let responseProfile = profile
  if (coachAccount?.status === 'enabled') {
    const { data: refreshedProfile, error: refreshedProfileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
    if (refreshedProfileError || !refreshedProfile) {
      return NextResponse.json({ error: refreshedProfileError?.message || '讀取教練帳號狀態失敗。' }, { status: 500 })
    }
    responseProfile = refreshedProfile
  }
  return accountResponse({ ...responseProfile, gender }, coachAccount)
}
