import 'server-only'
import { getCoachVisibleEnrollments } from '@/lib/coach-enrollments-server'
import { coachEmergencyContact } from '@/lib/coach-emergency-contacts'
import { supabaseAdmin } from '@/lib/supabase-server'

const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''

async function readLeadPages(source: string, status: string) {
  if (!supabaseAdmin) throw new Error('Supabase 尚未設定。')
  const rows: Record<string, unknown>[] = []
  for (let from = 0; ; from += 500) {
    let query = supabaseAdmin.from('signup_leads').select('*')
    if (source) query = query.eq('source', source)
    if (status) query = query.eq('status', status)
    const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(from, from + 499)
    if (error) throw error
    rows.push(...((data ?? []) as unknown as Record<string, unknown>[]))
    if (!data || data.length < 500) break
  }
  return rows
}

async function attachSeasonNames(rows: Record<string, unknown>[]) {
  if (!supabaseAdmin) throw new Error('Supabase 尚未設定。')
  const ids = [...new Set(rows.map(row => text(row.season_id)).filter(Boolean))]
  const names = new Map<string, string>()
  if (ids.length) {
    const { data, error } = await supabaseAdmin.from('course_seasons').select('id, name, code').in('id', ids)
    if (error) throw error
    for (const season of data ?? []) names.set(season.id, text(season.name) || text(season.code))
  }
  return rows.map(row => ({ ...row, season_name: names.get(text(row.season_id)) || '' }))
}

/** Coaches receive only their assigned classes. Super admins receive every registration, still one row per signup. */
export async function loadEmergencyDirectory(options: { isAdmin: boolean; coachId: string; source?: string; status?: string }) {
  const source = text(options.source)
  const status = text(options.status)
  const rows = options.isAdmin
    ? await readLeadPages(source, status)
    : (await getCoachVisibleEnrollments(options.coachId)).filter(row => (!source || source === row.source) && (!status || status === row.status))
  return (await attachSeasonNames(rows)).map(row => coachEmergencyContact(row))
}
