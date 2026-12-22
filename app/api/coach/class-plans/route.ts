import { NextRequest, NextResponse } from 'next/server'
import { encodeClassSessionPlan, parseClassSessionPlan, type ClassSessionPlan } from '@/lib/class-session-plan'
import { getIsolatedTestAccount, updateIsolatedTestState } from '@/lib/test-account'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { CLASS_SESSION_FEATURE_DISABLED_MESSAGE, CLASS_SESSION_PLAN_ENABLED } from '@/lib/class-session-features'

const headers = { 'Cache-Control': 'no-store' }

function clean(value: unknown, length = 500) {
  return typeof value === 'string' ? value.trim().slice(0, length) : ''
}

function weekStart(sessionDate: string) {
  const date = new Date(`${sessionDate}T12:00:00+08:00`)
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', weekday: 'short' }).format(date)
  const index = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday)
  const monday = new Date(date.getTime() - ((index + 6) % 7) * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(monday)
}

type SandboxClassPlan = ClassSessionPlan & { id: string }

function sandboxPlans(state: Record<string, unknown>) {
  return Array.isArray(state.classPlans) ? state.classPlans as SandboxClassPlan[] : []
}

async function requireCoach(request: NextRequest) {
  if (!supabaseAdmin) return { error: NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers }) }
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) return { error: NextResponse.json({ error: '請先登入教練帳號。' }, { status: 401, headers }) }
  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount) {
    if (testAccount.currentMode !== 'coach') return { error: NextResponse.json({ error: '請先切換至教練測試模式。' }, { status: 403, headers }) }
    return { user, isAdmin: false, testAccount }
  }
  const { data: profile, error } = await supabaseAdmin.from('profiles').select('id, role').eq('id', user.id).maybeSingle()
  if (error) return { error: NextResponse.json({ error: error.message }, { status: 500, headers }) }
  if (!profile || !['coach', 'admin'].includes(profile.role)) {
    return { error: NextResponse.json({ error: '目前帳號沒有教練權限。' }, { status: 403, headers }) }
  }
  return { user, isAdmin: profile.role === 'admin', testAccount: null }
}

export async function GET(request: NextRequest) {
  if (!CLASS_SESSION_PLAN_ENABLED) return NextResponse.json({ plans: [] }, { headers })
  const auth = await requireCoach(request)
  if ('error' in auth) return auth.error
  const sessionDate = clean(request.nextUrl.searchParams.get('sessionDate'), 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
    return NextResponse.json({ plans: [] }, { headers })
  }
  if (auth.testAccount) {
    const plans = sandboxPlans(auth.testAccount.sandboxState).filter((plan) => plan.sessionDate === sessionDate)
    return NextResponse.json({ plans, isolatedTest: true }, { headers })
  }
  const { data, error } = await supabaseAdmin!
    .from('training_plans')
    .select('id, note, coach_id, workout_date')
    .eq('coach_id', auth.user.id)
    .eq('workout_date', sessionDate)
    .like('note', '[[class-session]]%')
    .limit(40)
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers })
  const plans = (data ?? []).flatMap((row) => {
    const plan = parseClassSessionPlan(row.note)
    return plan ? [{ id: row.id, ...plan }] : []
  })
  return NextResponse.json({ plans }, { headers })
}

export async function POST(request: NextRequest) {
  if (!CLASS_SESSION_PLAN_ENABLED) return NextResponse.json({ error: CLASS_SESSION_FEATURE_DISABLED_MESSAGE }, { status: 403, headers })
  const auth = await requireCoach(request)
  if ('error' in auth) return auth.error
  const body = await request.json().catch(() => ({})) as Record<string, unknown>
  const courseSeasonCourseId = clean(body.courseSeasonCourseId, 80)
  const sessionDate = clean(body.sessionDate, 10)
  const startTime = clean(body.startTime, 5)
  const title = clean(body.title, 80) || '本班訓練'
  const planBody = clean(body.body, 800)
  if (!courseSeasonCourseId || !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate) || !/^\d{2}:\d{2}$/.test(startTime) || !planBody) {
    return NextResponse.json({ error: '請填寫這一堂的訓練內容。' }, { status: 400, headers })
  }
  const publishedAt = new Date().toISOString()
  const note = encodeClassSessionPlan({
    courseSeasonCourseId,
    sessionDate,
    startTime,
    title,
    body: planBody,
    publishedAt,
  })
  if (auth.testAccount) {
    await updateIsolatedTestState(auth.testAccount, (state) => {
      const current = sandboxPlans(state).filter((plan) => !(plan.courseSeasonCourseId === courseSeasonCourseId && plan.sessionDate === sessionDate))
      current.push({ id: `sandbox-plan-${courseSeasonCourseId}-${sessionDate}`, courseSeasonCourseId, sessionDate, startTime, title, body: planBody, publishedAt })
      return { ...state, classPlans: current }
    })
    return NextResponse.json({ message: '訓練計劃已留在預覽沙盒。學員要到上課前 1 小時，或 GPS 打卡成功後，才看得到。', isolatedTest: true }, { headers })
  }
  if (!auth.isAdmin) {
    const { data: membership, error } = await supabaseAdmin!
      .from('course_coach_memberships')
      .select('coach_id')
      .eq('course_season_course_id', courseSeasonCourseId)
      .eq('coach_id', auth.user.id)
      .maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers })
    if (!membership) return NextResponse.json({ error: '只能為自己的班撰寫訓練計劃。' }, { status: 403, headers })
  }
  const { data: existing, error: existingError } = await supabaseAdmin!
    .from('training_plans')
    .select('id, note')
    .eq('coach_id', auth.user.id)
    .eq('workout_date', sessionDate)
    .like('note', '[[class-session]]%')
    .limit(40)
  if (existingError) return NextResponse.json({ error: existingError.message }, { status: 500, headers })
  const current = (existing ?? []).find((row) => parseClassSessionPlan(row.note)?.courseSeasonCourseId === courseSeasonCourseId)
  if (current) {
    const { error } = await supabaseAdmin!.from('training_plans').update({ title, target: planBody, note }).eq('id', current.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers })
    return NextResponse.json({ message: '訓練計劃已更新。學員要到上課前 1 小時，或 GPS 打卡成功後，才看得到。' }, { headers })
  }
  const { error } = await supabaseAdmin!.from('training_plans').insert({
    student_id: auth.user.id,
    coach_id: auth.user.id,
    week_number: 1,
    week_start: weekStart(sessionDate),
    workout_date: sessionDate,
    day_label: '本堂',
    title,
    target: planBody,
    pace: '',
    note,
    sort_order: 0,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers })
  return NextResponse.json({ message: '訓練計劃已發布。學員要到上課前 1 小時，或 GPS 打卡成功後，才看得到。' }, { headers })
}
