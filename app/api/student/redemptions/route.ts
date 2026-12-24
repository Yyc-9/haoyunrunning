import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { pointsBalance } from '@/lib/achievement-catalog'
import { giftBySlug, redemptionQueueLabel } from '@/lib/student-medals'
import { classCoachQueue, earnedMedalSlugs, missingSchema } from '@/lib/point-redemption-server'
import { gpsPointsForStudent } from '@/lib/student-gps-points-server'
import { getIsolatedTestAccount, updateIsolatedTestState } from '@/lib/test-account'

const headers = { 'Cache-Control': 'no-store' }
const notReady = NextResponse.json({ ready: false, redemptions: [], error: '兌換隊列尚未啟用，沒有建立訂單。' }, { status: 503, headers })

function sandboxRedemptions(state: Record<string, unknown>) {
  return Array.isArray(state.pointRedemptions) ? state.pointRedemptions as Array<Record<string, unknown>> : []
}

export async function GET(request: NextRequest) {
  if (!supabaseAdmin) return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers })
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) return NextResponse.json({ error: '請先登入。' }, { status: 401, headers })
  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount) {
    return NextResponse.json({ ready: true, redemptions: sandboxRedemptions(testAccount.sandboxState), isolatedTest: true }, { headers })
  }
  const { data, error } = await supabaseAdmin
    .from('point_redemptions')
    .select('id, gift_name, points_cost, class_name, coach_name, assignee, status, created_at')
    .eq('student_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) return missingSchema(error) ? notReady : NextResponse.json({ error: error.message }, { status: 500, headers })
  return NextResponse.json({ ready: true, redemptions: data ?? [] }, { headers })
}

export async function POST(request: NextRequest) {
  if (!supabaseAdmin) return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers })
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user?.email) return NextResponse.json({ error: '請先登入。' }, { status: 401, headers })
  const body = await request.json().catch(() => ({})) as { giftSlug?: string }
  const gift = giftBySlug(typeof body.giftSlug === 'string' ? body.giftSlug : '')
  if (!gift) return NextResponse.json({ error: '找不到這項禮品。' }, { status: 400, headers })
  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount) {
    const existing = sandboxRedemptions(testAccount.sandboxState)
    const spent = existing.reduce((sum, row) => sum + (Number(row.points_cost) || 0), 0)
    const sandboxMedals = Array.isArray(testAccount.sandboxState.sandboxMedals) ? testAccount.sandboxState.sandboxMedals as string[] : []
    const sandboxGps = Array.isArray(testAccount.sandboxState.sandboxGpsPointKeys) ? testAccount.sandboxState.sandboxGpsPointKeys.length : 0
    const realSlugs = testAccount.previewOnly ? [] : await earnedMedalSlugs(user.id)
    const realGps = testAccount.previewOnly ? 0 : (await gpsPointsForStudent(user.id)).points
    if (pointsBalance([...realSlugs, ...sandboxMedals], spent, sandboxGps + realGps).available < gift.cost) {
      return NextResponse.json({ error: '積分還不夠兌換這項禮品。' }, { status: 400, headers })
    }
    const redemption = {
      id: `sandbox-redemption-${Date.now()}`,
      gift_name: gift.name,
      gift_slug: gift.slug,
      points_cost: gift.cost,
      class_name: testAccount.assignedCourseSlug,
      coach_name: '預覽沙盒',
      assignee: 'coach',
      status: 'queued',
      created_at: new Date().toISOString(),
    }
    await updateIsolatedTestState(testAccount, (state) => ({
      ...state,
      pointRedemptions: [...sandboxRedemptions(state), redemption],
    }))
    return NextResponse.json({
      ready: true,
      redemption,
      queue: redemptionQueueLabel({ assignee: 'coach', className: '預覽沙盒', coachName: '預覽沙盒' }),
      message: '兌換單只留在預覽沙盒，沒有進入正式隊列，也不經財務對帳。',
      isolatedTest: true,
    }, { headers })
  }

  const { error: readyError } = await supabaseAdmin.from('point_redemptions').select('id').eq('student_id', user.id).limit(1)
  if (readyError) return missingSchema(readyError) ? notReady : NextResponse.json({ error: readyError.message }, { status: 500, headers })

  const [slugs, spentResult, queue, gps] = await Promise.all([
    earnedMedalSlugs(user.id),
    supabaseAdmin.from('point_redemptions').select('points_cost').eq('student_id', user.id).in('status', ['queued', 'delivered']),
    classCoachQueue(user.email),
    gpsPointsForStudent(user.id),
  ])
  if (spentResult.error) return missingSchema(spentResult.error) ? notReady : NextResponse.json({ error: spentResult.error.message }, { status: 500, headers })
  const spent = (spentResult.data ?? []).reduce((sum, row) => sum + (Number(row.points_cost) || 0), 0)
  const balance = pointsBalance(slugs, spent, gps.points)
  if (balance.available < gift.cost) return NextResponse.json({ error: '積分還不夠兌換這項禮品。' }, { status: 400, headers })

  const { data, error } = await supabaseAdmin.from('point_redemptions').insert({
    student_id: user.id,
    gift_slug: gift.slug,
    gift_name: gift.name,
    points_cost: gift.cost,
    class_name: queue.className,
    course_season_course_id: queue.courseId,
    coach_profile_ids: queue.coachProfileIds,
    coach_name: queue.coachName,
    assignee: queue.assignee,
    status: 'queued',
  }).select('id, gift_name, assignee, class_name, coach_name').single()
  if (error || !data) return missingSchema(error) ? notReady : NextResponse.json({ error: error?.message || '兌換沒有建立。' }, { status: 500, headers })

  return NextResponse.json({
    ready: true,
    redemption: data,
    queue: redemptionQueueLabel({ assignee: queue.assignee, className: queue.className, coachName: queue.coachName }),
    message: queue.assignee === 'coach'
      ? '兌換單已進入班級教練的隊列。禮品於上課時線下交付，不經財務對帳。'
      : '這個班沒有可歸屬的教練，兌換單改由超級管理員安排。禮品線下交付，不經財務對帳。',
  }, { headers })
}
