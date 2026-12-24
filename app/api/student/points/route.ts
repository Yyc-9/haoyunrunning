import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUser, supabaseAdmin } from '@/lib/supabase-server'
import { pointsFromMedals } from '@/lib/achievement-catalog'
import { rankByPoints } from '@/lib/student-medals'
import { earnedMedalSlugs } from '@/lib/point-redemption-server'
import { gpsPointsByStudent } from '@/lib/student-gps-points-server'
import { totalStudentPoints } from '@/lib/student-gps-points'
import { getIsolatedTestAccount } from '@/lib/test-account'

const headers = { 'Cache-Control': 'no-store' }

function sandboxGpsPoints(state: Record<string, unknown>) {
  return Array.isArray(state.sandboxGpsPointKeys) ? state.sandboxGpsPointKeys.length : 0
}

export async function GET(request: NextRequest) {
  if (!supabaseAdmin) return NextResponse.json({ error: 'Supabase 尚未設定。' }, { status: 500, headers })
  const user = await getAuthedUser(request.headers.get('authorization'))
  if (!user) return NextResponse.json({ error: '請先登入。' }, { status: 401, headers })
  const testAccount = await getIsolatedTestAccount(user)
  if (testAccount?.previewOnly) {
    const medals = Array.isArray(testAccount.sandboxState.sandboxMedals) ? testAccount.sandboxState.sandboxMedals as string[] : []
    const spent = (Array.isArray(testAccount.sandboxState.pointRedemptions) ? testAccount.sandboxState.pointRedemptions as Array<{ points_cost?: number }> : [])
      .reduce((sum, row) => sum + (Number(row.points_cost) || 0), 0)
    const points = Math.max(0, totalStudentPoints(pointsFromMedals(medals), sandboxGpsPoints(testAccount.sandboxState)) - spent)
    return NextResponse.json({
      points,
      rank: null,
      ranking: [{ rank: 1, name: '預覽沙盒', points, mine: true }],
      isolatedTest: true,
    }, { headers })
  }

  const { data, error } = await supabaseAdmin.from('profile_achievements').select('profile_id, achievement_badges(slug)')
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers })

  const slugsByProfile = new Map<string, string[]>()
  for (const row of data ?? []) {
    const profileId = String(row.profile_id || '')
    if (!profileId) continue
    const badge = row.achievement_badges as { slug?: string } | { slug?: string }[] | null
    const slugs = Array.isArray(badge) ? badge.map((item) => item.slug || '') : badge?.slug ? [badge.slug] : []
    slugsByProfile.set(profileId, [...(slugsByProfile.get(profileId) ?? []), ...slugs.filter(Boolean)])
  }
  if (!slugsByProfile.has(user.id)) slugsByProfile.set(user.id, await earnedMedalSlugs(user.id))

  let gpsTotals = new Map<string, number>()
  try {
    gpsTotals = (await gpsPointsByStudent()).totals
  } catch (gpsError) {
    return NextResponse.json({ error: gpsError instanceof Error ? gpsError.message : '積分讀取失敗。' }, { status: 500, headers })
  }
  for (const studentId of gpsTotals.keys()) {
    if (!slugsByProfile.has(studentId)) slugsByProfile.set(studentId, [])
  }

  const ids = [...slugsByProfile.keys()]
  const { data: profiles, error: profileError } = ids.length
    ? await supabaseAdmin.from('profiles').select('id, name, nickname').in('id', ids)
    : { data: [], error: null }
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500, headers })
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.nickname || profile.name || '跑者']))
  const ranked = rankByPoints([...slugsByProfile.entries()].map(([id, slugs]) => ({
    id,
    name: names.get(id) || '跑者',
    points: totalStudentPoints(pointsFromMedals(slugs), gpsTotals.get(id) ?? 0),
  })))
  const mine = ranked.find((row) => row.id === user.id) ?? { id: user.id, name: names.get(user.id) || '跑者', points: 0, rank: ranked.length + 1 }
  return NextResponse.json({
    points: mine.points,
    rank: mine.rank,
    ranking: ranked.slice(0, 20).map((row) => ({ rank: row.rank, name: row.name, points: row.points, mine: row.id === user.id })),
  }, { headers })
}
