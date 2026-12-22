import 'server-only'

import { supabaseAdmin } from '@/lib/supabase-server'
import { normalizeStudentEmail, type ReturningStudentMatch } from '@/lib/returning-student-match'

export type { ReturningStudentMatch }

export async function getReturningStudent(email: string, currentSeasonId: string) {
  if (!supabaseAdmin) {
    return { data: null, error: new Error('Supabase 尚未設定。') }
  }

  const normalized = normalizeStudentEmail(email)
  const legacyResult = await supabaseAdmin
    .from('legacy_students')
    .select('name')
    .eq('email', normalized)
    .maybeSingle()

  if (legacyResult.error) {
    return { data: null, error: legacyResult.error }
  }
  if (legacyResult.data) {
    return { data: { name: String(legacyResult.data.name ?? '') } satisfies ReturningStudentMatch, error: null }
  }

  // Do not filter course_seasons.status. Archived quarters such as 2026-Q3 still identify returning students.
  const priorResult = await supabaseAdmin
    .from('signup_leads')
    .select('name, season_id')
    .eq('source', 'course_payment')
    .eq('email', normalized)
    .eq('status', 'approved')
    .neq('season_id', currentSeasonId)
    .limit(1)
    .maybeSingle()

  if (priorResult.error) {
    return { data: null, error: priorResult.error }
  }
  if (priorResult.data?.season_id) {
    return { data: { name: String(priorResult.data.name ?? '') } satisfies ReturningStudentMatch, error: null }
  }

  return { data: null, error: null }
}
