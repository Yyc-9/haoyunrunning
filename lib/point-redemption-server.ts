import 'server-only'

import { supabaseAdmin } from '@/lib/supabase-server'
import { redemptionAssignee } from '@/lib/student-medals'

export function missingSchema(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return ['42P01', 'PGRST205', 'PGRST204'].includes(error.code || '')
    || /does not exist|schema cache|could not find the table/i.test(error.message || '')
}

export async function earnedMedalSlugs(profileId: string) {
  if (!supabaseAdmin) return []
  const { data, error } = await supabaseAdmin
    .from('profile_achievements')
    .select('achievement_badges(slug)')
    .eq('profile_id', profileId)
  if (error) throw error
  return (data ?? []).flatMap((row) => {
    const badge = row.achievement_badges as { slug?: string } | { slug?: string }[] | null
    if (Array.isArray(badge)) return badge.map((item) => item.slug || '').filter(Boolean)
    return badge?.slug ? [badge.slug] : []
  })
}

export async function classCoachQueue(email: string) {
  if (!supabaseAdmin) return { courseId: null as string | null, className: '', coachName: '', ...redemptionAssignee([]) }
  const { data: lead, error } = await supabaseAdmin
    .from('signup_leads')
    .select('course_season_course_id')
    .eq('source', 'course_payment')
    .ilike('email', email.trim())
    .eq('registration_status', 'active')
    .not('course_season_course_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  const courseId = lead?.course_season_course_id ?? null
  if (!courseId) return { courseId, className: '', coachName: '', ...redemptionAssignee([]) }

  const [{ data: memberships, error: membershipError }, { data: course, error: courseError }] = await Promise.all([
    supabaseAdmin.from('course_coach_memberships').select('coach_id').eq('course_season_course_id', courseId),
    supabaseAdmin.from('course_season_courses').select('course_slug, course_data').eq('id', courseId).maybeSingle(),
  ])
  if (membershipError) throw membershipError
  if (courseError) throw courseError
  const coachIds = [...new Set((memberships ?? []).map((row) => String(row.coach_id || '')).filter(Boolean))]
  const courseData = course?.course_data as { name?: string } | null
  const className = courseData?.name || course?.course_slug || ''
  let coachName = ''
  if (coachIds.length) {
    const { data: coaches, error: coachError } = await supabaseAdmin.from('profiles').select('name').in('id', coachIds)
    if (coachError) throw coachError
    coachName = (coaches ?? []).map((row) => row.name).filter(Boolean).join('、')
  }
  return { courseId, className, coachName, ...redemptionAssignee(coachIds) }
}
