import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { missingSchema } from '@/lib/point-redemption-server'
import { getIsolatedTestAccount, updateIsolatedTestState } from '@/lib/test-account'

const headers = { 'Cache-Control': 'no-store' }

async function viewer(request: NextRequest) {
  if (!supabaseAdmin) return { response: NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers }) }
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) return { response: NextResponse.json({ error: '請先登入。' }, { status: 401, headers }) }
  const { data: profile, error } = await supabaseAdmin.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (error) return { response: NextResponse.json({ error: error.message }, { status: 500, headers }) }
  if (profile?.role !== 'coach' && profile?.role !== 'admin') {
    return { response: NextResponse.json({ error: '只有班級教練或超級管理員可以查看兌換隊列。' }, { status: 403, headers }) }
  }
  const testAccount = await getIsolatedTestAccount(user)
  return { user, isAdmin: profile.role === 'admin', testAccount }
}

export async function GET(request: NextRequest) {
  const auth = await viewer(request)
  if ('response' in auth) return auth.response
  if (auth.testAccount) {
    const rows = Array.isArray(auth.testAccount.sandboxState.pointRedemptions) ? auth.testAccount.sandboxState.pointRedemptions as Array<Record<string, unknown>> : []
    return NextResponse.json({
      ready: true,
      isolatedTest: true,
      redemptions: rows.map((row) => ({
        id: String(row.id),
        giftName: String(row.gift_name ?? ''),
        pointsCost: Number(row.points_cost) || 0,
        className: String(row.class_name ?? ''),
        coachName: '預覽沙盒',
        assignee: 'coach',
        status: String(row.status ?? 'queued'),
        createdAt: String(row.created_at ?? ''),
        studentName: '預覽學員',
      })),
    }, { headers })
  }
  const { data, error } = await supabaseAdmin!
    .from('point_redemptions')
    .select('id, gift_name, points_cost, class_name, coach_name, coach_profile_ids, assignee, status, created_at, student_id')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) {
    if (missingSchema(error)) return NextResponse.json({ ready: false, redemptions: [] }, { headers })
    return NextResponse.json({ error: error.message }, { status: 500, headers })
  }
  const visible = (data ?? []).filter((row) => {
    const coaches = Array.isArray(row.coach_profile_ids) ? row.coach_profile_ids : []
    if (coaches.includes(auth.user.id)) return true
    return auth.isAdmin && row.assignee === 'super_admin'
  })
  const studentIds = [...new Set(visible.map((row) => row.student_id).filter(Boolean))]
  const { data: students } = studentIds.length
    ? await supabaseAdmin!.from('profiles').select('id, name, nickname').in('id', studentIds)
    : { data: [] }
  const names = new Map((students ?? []).map((student) => [student.id, student.nickname || student.name || '學員']))
  return NextResponse.json({
    ready: true,
    redemptions: visible.map((row) => ({
      id: row.id,
      giftName: row.gift_name,
      pointsCost: row.points_cost,
      className: row.class_name,
      coachName: row.coach_name,
      assignee: row.assignee,
      status: row.status,
      createdAt: row.created_at,
      studentName: names.get(row.student_id) || '學員',
    })),
  }, { headers })
}

export async function PATCH(request: NextRequest) {
  const auth = await viewer(request)
  if ('response' in auth) return auth.response
  const body = await request.json().catch(() => ({})) as { id?: string }
  const id = typeof body.id === 'string' ? body.id : ''
  if (auth.testAccount) {
    const rows = Array.isArray(auth.testAccount.sandboxState.pointRedemptions) ? auth.testAccount.sandboxState.pointRedemptions as Array<Record<string, unknown>> : []
    if (!rows.some((row) => row.id === id)) return NextResponse.json({ error: '兌換單不存在。' }, { status: 404, headers })
    await updateIsolatedTestState(auth.testAccount, (state) => ({
      ...state,
      pointRedemptions: (Array.isArray(state.pointRedemptions) ? state.pointRedemptions as Array<Record<string, unknown>> : []).map((row) => row.id === id ? { ...row, status: 'delivered' } : row),
    }))
    return NextResponse.json({ ok: true, isolatedTest: true }, { headers })
  }
  if (!/^[\da-f-]{36}$/i.test(id)) return NextResponse.json({ error: '兌換單不存在。' }, { status: 400, headers })
  const { data: row, error } = await supabaseAdmin!.from('point_redemptions').select('id, assignee, coach_profile_ids, status').eq('id', id).maybeSingle()
  if (error) return missingSchema(error) ? NextResponse.json({ ready: false, error: '兌換隊列尚未啟用。' }, { status: 503, headers }) : NextResponse.json({ error: error.message }, { status: 500, headers })
  if (!row) return NextResponse.json({ error: '兌換單不存在。' }, { status: 404, headers })
  const coaches = Array.isArray(row.coach_profile_ids) ? row.coach_profile_ids : []
  const allowed = coaches.includes(auth.user.id) || (auth.isAdmin && row.assignee === 'super_admin')
  if (!allowed) return NextResponse.json({ error: '這張兌換單不在你的隊列。' }, { status: 403, headers })
  const { error: updateError } = await supabaseAdmin!.from('point_redemptions').update({ status: 'delivered', delivered_at: new Date().toISOString() }).eq('id', id)
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500, headers })
  return NextResponse.json({ ok: true }, { headers })
}
