import { NextResponse } from 'next/server'
import {
  json,
  cleanText,
  normalizeEmail,
  isValidEmail,
  findAuthUserByEmail,
  coachAccountActionError,
  type AdminPatchBody,
} from '@/app/api/admin/admin-shared'
import { supabaseAdmin } from '@/lib/supabase-server'

type AdminActor = { user: { id: string }; adminProfile: { id: string } }

export async function handleCoachPatch(auth: AdminActor, body: AdminPatchBody): Promise<NextResponse | null> {
  if (body.action === 'create_coach_account') {
    const name = cleanText(body.name)
    const email = normalizeEmail(body.verificationEmail)
    if (!name || name.length > 80 || !['coach', 'assistant'].includes(body.kind || '') || !isValidEmail(email)) {
      return json({ error: '請填寫姓名、教練或助教身份，以及有效的登入信箱。' }, { status: 400 })
    }
    const { data: account, error } = await supabaseAdmin!.rpc('admin_create_coach', {
      p_actor_id: auth.user.id, p_name: name, p_kind: body.kind, p_email: email,
    })
    if (error) {
      if (error.code === 'PGRST202') return json({ error: '新增教練功能尚未完成資料庫更新，未新增任何資料。' }, { status: 503 })
      const mapped = coachAccountActionError(error)
      return json({ error: mapped.error }, { status: mapped.status })
    }
    return json({ account, message: account?.status === 'enabled'
      ? '已新增並啟用帳號；可在季度課程分配班級。公開介紹暫不發布。'
      : '已新增並登記登入信箱；完成註冊與信箱驗證後啟用。公開介紹暫不發布。' })
  }

  if (body.action === 'register_coach_account') {
    const coachKey = cleanText(body.coachKey)
    const verificationEmail = normalizeEmail(body.verificationEmail)
    const note = cleanText(body.note).slice(0, 500)
    if (!/^[A-Za-z0-9-]{1,80}$/.test(coachKey)) {
      return json({ error: '請先選擇要登記的公開教練身份。' }, { status: 400 })
    }
    if (!isValidEmail(verificationEmail)) {
      return json({ error: '請填寫這位教練實際登入網站的有效信箱。' }, { status: 400 })
    }

    const authLookup = await findAuthUserByEmail(verificationEmail)
    if (authLookup.error) {
      return json({ error: '目前無法確認登入帳號，未寫入教練登記。' }, { status: 503 })
    }
    const authUser = authLookup.user
    const { data: account, error } = await supabaseAdmin!.rpc('register_coach_account', {
      p_actor_id: auth.user.id,
      p_coach_key: coachKey,
      p_email: verificationEmail,
      p_profile_id: authUser?.id ?? null,
      p_email_confirmed: Boolean(authUser?.email_confirmed_at),
      p_note: note,
    })
    if (error) {
      const mapped = coachAccountActionError(error)
      return json({ error: mapped.error, code: error.code || 'COACH_ACCOUNT_OPERATION_FAILED' }, { status: mapped.status })
    }
    const status = account?.status === 'enabled' ? 'enabled' : 'pending'
    return json({
      account,
      message: status === 'enabled'
        ? '已登記並啟用教練帳號。'
        : authUser
          ? '已登記教練帳號；完成信箱驗證後即可啟用。'
          : '已登記教練信箱；待教練首次登入並完成信箱驗證後啟用。',
    })
  }

  if (body.action === 'set_coach_account_status') {
    const allowlistId = cleanText(body.allowlistId)
    const enabled = body.enabled === true
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(allowlistId)) {
      return json({ error: '教練帳號登記 ID 無效。' }, { status: 400 })
    }

    const { data: allowlist, error: allowlistError } = await supabaseAdmin!
      .from('coach_account_allowlist')
      .select('id, email, profile_id, status')
      .eq('id', allowlistId)
      .maybeSingle()
    if (allowlistError || !allowlist) {
      return json({ error: allowlistError?.message || '找不到這筆教練帳號登記。' }, { status: 404 })
    }

    const authLookup = enabled ? await findAuthUserByEmail(normalizeEmail(allowlist.email)) : { user: null, error: null }
    if (authLookup.error) {
      return json({ error: '目前無法確認登入帳號，未變更教練狀態。' }, { status: 503 })
    }
    const authUser = authLookup.user
    if (enabled && allowlist.profile_id && authUser && allowlist.profile_id !== authUser.id) {
      return json({ error: '這筆教練登記已綁定其他帳號，未套用啟用操作。' }, { status: 409 })
    }
    const { data: account, error } = await supabaseAdmin!.rpc('set_coach_account_status', {
      p_actor_id: auth.user.id,
      p_allowlist_id: allowlistId,
      p_enabled: enabled,
      p_profile_id: enabled ? authUser?.id ?? null : allowlist.profile_id ?? null,
      p_login_email: enabled ? authUser?.email ?? '' : '',
      p_email_confirmed: enabled ? Boolean(authUser?.email_confirmed_at) : false,
      p_reason: cleanText(body.reason).slice(0, 500),
    })
    if (error) {
      const mapped = coachAccountActionError(error)
      return json({ error: mapped.error, code: error.code || 'COACH_ACCOUNT_OPERATION_FAILED' }, { status: mapped.status })
    }
    return json({
      account,
      message: enabled ? '教練帳號已重新啟用；若尚未完成信箱驗證，會保持待啟用。' : '教練帳號已停用，之後登入不會自動恢復。',
    })
  }

  if (body.action === 'create_coach_invite') {
    return json({ error: '教練認證碼已取消，請改用登記信箱管理教練帳號。', code: 'COACH_CODE_RETIRED' }, { status: 410 })
  }

  if (body.action === 'set_coach_role') {
    return json({ error: '舊版教練角色操作已取消，請改用教練帳號登記／停用／啟用。', code: 'COACH_ROLE_ACTION_RETIRED' }, { status: 410 })
  }

  if (body.action === 'link_coach_public_profile') {
    const userId = cleanText(body.userId)
    const coachKey = cleanText(body.coachKey)
    if (!userId) return json({ error: '缺少使用者 ID。' }, { status: 400 })

    const { data: target, error: targetError } = await supabaseAdmin!
      .from('profiles')
      .select('id, role')
      .eq('id', userId)
      .single()
    if (targetError || !target) return json({ error: targetError?.message || '找不到使用者。' }, { status: 404 })
    if (!['coach', 'admin'].includes(target.role)) return json({ error: '請先授予這個帳號教練權限。' }, { status: 400 })

    if (coachKey) {
      const { data: publicProfile, error: publicProfileError } = await supabaseAdmin!
        .from('coach_public_profiles')
        .select('coach_key, owner_profile_id')
        .eq('coach_key', coachKey)
        .maybeSingle()
      if (publicProfileError || !publicProfile) {
        return json({ error: publicProfileError?.message || '找不到要連結的公開教練資料。' }, { status: 404 })
      }
      if (publicProfile.owner_profile_id && publicProfile.owner_profile_id !== userId) {
        return json({ error: '這份公開教練資料已經連結其他帳號，未套用這次變更。' }, { status: 409 })
      }
      const { data: existingLink, error: existingLinkError } = await supabaseAdmin!
        .from('coach_public_profiles')
        .select('coach_key')
        .eq('owner_profile_id', userId)
        .neq('coach_key', coachKey)
        .maybeSingle()
      if (existingLinkError) return json({ error: existingLinkError.message }, { status: 500 })
      if (existingLink) {
        return json({ error: '這個帳號已連結其他公開教練身份，請先解除原連結。' }, { status: 409 })
      }
    }

    const { error: clearOwnerError } = await supabaseAdmin!
      .from('coach_public_profiles')
      .update({ owner_profile_id: null })
      .eq('owner_profile_id', userId)
    if (clearOwnerError) return json({ error: clearOwnerError.message }, { status: 500 })

    if (coachKey) {
      const { data: linked, error: linkError } = await supabaseAdmin!
        .from('coach_public_profiles')
        .update({ owner_profile_id: userId })
        .eq('coach_key', coachKey)
        .is('owner_profile_id', null)
        .select('coach_key')
        .maybeSingle()
      if (linkError || !linked) return json({ error: linkError?.message || '這份公開教練資料剛剛已被其他帳號連結。' }, { status: 409 })
    }

    return json({ message: coachKey ? '教練帳號與公開資料已連結。' : '已解除公開教練資料連結。' })
  }
  return null
}
