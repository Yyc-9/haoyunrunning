import 'server-only'

import { supabaseAdmin } from '@/lib/supabase-server'

/** 沿用 profile_achievements。勳章列尚未建立時直接略過，不影響打卡或成績上傳本身。 */
export async function awardProfileBadge(profileId: string, slug: string, reason: string) {
  if (!supabaseAdmin || !profileId || !slug) return false
  try {
    const { data: badge, error } = await supabaseAdmin
      .from('achievement_badges')
      .select('id')
      .eq('slug', slug)
      .eq('active', true)
      .maybeSingle()
    if (error || !badge) return false
    const { error: upsertError } = await supabaseAdmin.from('profile_achievements').upsert(
      { profile_id: profileId, badge_id: badge.id, reason },
      { onConflict: 'profile_id,badge_id', ignoreDuplicates: true },
    )
    return !upsertError
  } catch {
    return false
  }
}
