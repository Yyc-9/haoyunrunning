import { NextRequest, NextResponse } from 'next/server'
import { describeSessionPlanAccess } from '@/lib/class-session-plan'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'

const noStore = { 'Cache-Control': 'no-store' }

function clean(value: unknown, max = 2000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

async function coachContext(request: NextRequest) {
  if (!supabaseAdmin) return { error: NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers: noStore }) }
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) return { error: NextResponse.json({ error: '請先登入教練帳號。' }, { status: 401, headers: noStore }) }
  const { data: profile, error } = await supabaseAdmin.from('profiles').select('id, role').eq('id', user.id).single()
  if (error || !profile || !['coach', 'admin'].includes(profile.role)) {
    return { error: NextResponse.json({ error: '目前帳號尚未取得教練權限。' }, { status: 403, headers: noStore }) }
  }
  return { user, role: profile.role as string }
}

async function canWriteClass(coachId: string, role: string, courseId: string) {
  if (role === 'admin') return true
  const { data, error } = await supabaseAdmin!
    .from('course_coach_memberships')
    .select('coach_id')
    .eq('course_season_course_id', courseId)
    .eq('coach_id', coachId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return Boolean(data)
}

export async function GET(request: NextRequest) {
  const context = await coachContext(request)
  if ('error' in context) return context.error
  const courseId = clean(request.nextUrl.searchParams.get('courseSeasonCourseId'), 80)
  const sessionDate = clean(request.nextUrl.searchParams.get('sessionDate'), 10)
  const startTime = clean(request.nextUrl.searchParams.get('startTime'), 5)
  if (!courseId || !isDate(sessionDate) || !/^\d{2}:\d{2}$/.test(startTime)) {
    return NextResponse.json({ error: '請提供班級、課次與開始時間。' }, { status: 400, headers: noStore })
  }
  const allowed = await canWriteClass(context.user.id, context.role, courseId)
  if (!allowed) return NextResponse.json({ error: '只能查看自己任課班級的訓練計劃。' }, { status: 403, headers: noStore })
  const { data, error } = await supabaseAdmin!
    .from('class_session_plans')
    .select('id, title, body, published_at, updated_at')
    .eq('course_season_course_id', courseId)
    .eq('session_date', sessionDate)
    .maybeSingle()
  if (error) return NextResponse.json({ error: '訓練計劃資料表尚未套用，無法讀取。' }, { status: 503, headers: noStore })
  const sessionStart = new Date(`${sessionDate}T${startTime}:00+08:00`)
  const access = describeSessionPlanAccess({
    publishedAt: data?.published_at ?? null,
    sessionStart,
    now: new Date(),
    gps: 'idle',
  })
  return NextResponse.json({
    plan: data ?? null,
    reminderDue: access.reminderDue,
  }, { headers: noStore })
}

export async function POST(request: NextRequest) {
  const context = await coachContext(request)
  if ('error' in context) return context.error
  const body = await request.json().catch(() => ({})) as {
    courseSeasonCourseId?: unknown
    sessionDate?: unknown
    title?: unknown
    body?: unknown
    publish?: unknown
  }
  const courseId = clean(body.courseSeasonCourseId, 80)
  const sessionDate = clean(body.sessionDate, 10)
  const title = clean(body.title, 80)
  const planBody = clean(body.body, 2000)
  if (!courseId || !isDate(sessionDate) || !planBody) {
    return NextResponse.json({ error: '請填寫班級、課次與訓練計劃。' }, { status: 400, headers: noStore })
  }
  const allowed = await canWriteClass(context.user.id, context.role, courseId)
  if (!allowed) return NextResponse.json({ error: '只能為自己的班撰寫訓練計劃。' }, { status: 403, headers: noStore })
  const publish = body.publish === true
  const { data: existing, error: readError } = await supabaseAdmin!
    .from('class_session_plans')
    .select('id, published_at')
    .eq('course_season_course_id', courseId)
    .eq('session_date', sessionDate)
    .maybeSingle()
  if (readError) return NextResponse.json({ error: '訓練計劃資料表尚未套用，不會寫入。' }, { status: 503, headers: noStore })
  const publishedAt = publish ? (existing?.published_at ?? new Date().toISOString()) : null
  const payload = {
    course_season_course_id: courseId,
    session_date: sessionDate,
    coach_id: context.user.id,
    title,
    body: planBody,
    published_at: publishedAt,
  }
  const write = existing
    ? supabaseAdmin!.from('class_session_plans').update(payload).eq('id', existing.id)
    : supabaseAdmin!.from('class_session_plans').insert(payload)
  const { error } = await write
  if (error) return NextResponse.json({ error: '訓練計劃尚未能儲存。' }, { status: 503, headers: noStore })
  return NextResponse.json({ message: publish ? '訓練計劃已發布。學員在開課前 1 小時，並完成 GPS 打卡後才看得到。' : '訓練計劃已儲存，尚未發布。' }, { headers: noStore })
}
