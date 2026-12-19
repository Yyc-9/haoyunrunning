import 'server-only'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getCourseSeasons } from '@/lib/course-seasons-server'
import { overviewSeasonId } from '@/lib/course-seasons'
import { syncCoachSessionAssignments } from '@/lib/coach-session-duty'
import { allCourses } from '@/lib/goodluck-data'
import { buildCoachRosterCourses, rosterCourseId, type CoachRosterPayload, type RosterFeedback, type RosterProfile } from '@/lib/coach-roster'
import { coachSeasonAllowsFormalAccess, coachSeasonIsReadOnly, seasonLastClassDate } from '@/lib/coach-season-access'

/** Public roster projection intentionally omits emails, payloads and financial information. */
const rosterColumns = 'id, source, season_id, course_season_course_id, course_slug, name, status, registration_status'
const ownColumns = `${rosterColumns}, email, phone, preferred_course, registration_identity, instagram, goal, running_experience, billing_start_session_date, prior_attendance_claimed, amount_text, transfer_last_five, notes, payload`
const leadStatuses = ['pending_transfer', 'pending_review', 'approved', 'rejected']

async function readRosterPages(seasonId: string, columns: string, scope: 'all' | 'assigned' | 'legacy', visibleCourses: { id: string; slug: string }[]) {
  if (!supabaseAdmin) throw new Error('Supabase 尚未設定。')
  const rows: Record<string, unknown>[] = []
  const ids = visibleCourses.map(course => course.id)
  const slugs = visibleCourses.map(course => course.slug)
  for (let from = 0; ; from += 500) {
    let query = supabaseAdmin.from('signup_leads').select(columns)
      .eq('source', 'course_payment').eq('season_id', seasonId)
      .in('status', leadStatuses)
    if (scope === 'assigned') query = query.in('course_season_course_id', ids)
    if (scope === 'legacy') query = query.is('course_season_course_id', null).in('course_slug', slugs)
    const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(from, from + 499)
    if (error) throw error
    rows.push(...((data ?? []) as unknown as Record<string, unknown>[]))
    if (!data || data.length < 500) break
  }
  return rows
}

export async function getCoachRoster(coachId: string, requestedSeasonId = '', options: { includeAllClasses?: boolean } = {}): Promise<CoachRosterPayload> {
  if (!supabaseAdmin) throw new Error('Supabase 尚未設定。')
  const includeAllClasses = options.includeAllClasses === true
  const access = includeAllClasses ? 'admin' : 'coach'
  const availableSeasons = (await getCourseSeasons({ includeRegistrationStats: false })).filter(season => season.status !== 'draft')
  const selectedSeasonId = overviewSeasonId(availableSeasons, requestedSeasonId)
  if (requestedSeasonId && !availableSeasons.some(season => season.id === requestedSeasonId)) throw new Error('找不到這個季度。')
  const seasons = availableSeasons.map((item) => ({
    id: item.id, code: item.code, name: item.name, status: item.status, isCurrent: item.isCurrent,
    lastClassDate: seasonLastClassDate(item),
    readOnly: coachSeasonIsReadOnly(item),
  }))
  const season = availableSeasons.find(item => item.id === selectedSeasonId)
  if (!season) return { seasons, selectedSeasonId: '', courses: [], access }

  const historical = coachSeasonIsReadOnly(season)
  if (!historical) await syncCoachSessionAssignments()
  const courses = Object.entries(season.courseOfferingIds).map(([slug, id]) => ({
    id, slug, name: season.courseOverrides[slug]?.name || allCourses.find(course => course.slug === slug)?.name || slug,
  }))
  const ownCourseIds: string[] = []
  if (!includeAllClasses) {
    const { data: memberships, error: membershipError } = await supabaseAdmin.from('course_coach_memberships')
      .select('course_season_course_id').eq('coach_id', coachId)
    if (membershipError) throw membershipError
    ownCourseIds.push(...(memberships ?? []).map(row => row.course_season_course_id as string))
    if (historical) {
      // Archived quarters can predate the current membership table. Recover only
      // explicit quarter snapshots or scheduled teaching records, never today's defaults.
      const [{ data: identities, error: identityError }, { data: assignments, error: assignmentError }] = await Promise.all([
        supabaseAdmin.from('coach_public_profiles').select('coach_key').eq('owner_profile_id', coachId),
        supabaseAdmin.from('coach_session_assignments').select('course_season_course_id')
          .eq('season_id', season.id).eq('scheduled_coach_id', coachId),
      ])
      if (identityError) throw identityError
      if (assignmentError) throw assignmentError
      const coachKeys = new Set((identities ?? []).map(row => row.coach_key as string))
      ownCourseIds.push(...courses.filter(course => season.courseOverrides[course.slug]?.coachKeys?.some(key => coachKeys.has(key))).map(course => course.id))
      const historicalCourseIds = new Set(courses.map(course => course.id))
      ownCourseIds.push(...(assignments ?? []).map(row => row.course_season_course_id as string).filter(id => historicalCourseIds.has(id)))
    }
  }
  const visibleCourses = includeAllClasses ? courses : courses.filter(course => new Set(ownCourseIds).has(course.id))
  const visibleIds = new Set(visibleCourses.map(course => course.id))
  if (!includeAllClasses && visibleIds.size === 0) return { seasons, selectedSeasonId, courses: [], access }

  const registrations = includeAllClasses
    ? await readRosterPages(season.id, rosterColumns, 'all', visibleCourses)
    : [
        ...await readRosterPages(season.id, rosterColumns, 'assigned', visibleCourses),
        ...await readRosterPages(season.id, rosterColumns, 'legacy', visibleCourses),
      ]
  const scopedRegistrations = registrations.filter(row => visibleIds.has(rosterCourseId(row, courses)))
  const ownEnrollmentIds = [...new Set(scopedRegistrations.map(row => String(row.id)))]
  const ownDetails: Record<string, unknown>[] = []
  // Fetch private registration fields only after checking the class membership on the server.
  for (let from = 0; from < ownEnrollmentIds.length; from += 100) {
    const { data, error } = await supabaseAdmin.from('signup_leads').select(ownColumns)
      .eq('source', 'course_payment').eq('season_id', season.id).in('id', ownEnrollmentIds.slice(from, from + 100))
    if (error) throw error
    ownDetails.push(...(data ?? []))
  }

  const allowFormalAccess = coachSeasonAllowsFormalAccess(season)
  const formalProfiles: RosterProfile[] = []
  if (allowFormalAccess && ownDetails.some(row => row.status === 'approved')) {
    const { data: bindings, error: bindingError } = await supabaseAdmin.from('formal_coach_students')
      .select('student_id').eq('coach_id', coachId).eq('active', true)
    if (bindingError) throw bindingError
    const studentIds = [...new Set((bindings ?? []).map(row => row.student_id as string))]
    for (let from = 0; from < studentIds.length; from += 100) {
      const ids = studentIds.slice(from, from + 100)
      const [{ data: profiles, error: profileError }, { data: feedback, error: feedbackError }] = await Promise.all([
        supabaseAdmin.from('profiles').select('id, email, pb').in('id', ids),
        supabaseAdmin.from('training_feedback')
          .select('id, student_id, created_at, distance_km, pace_text, average_heart_rate, rpe, feeling, status')
          .in('student_id', ids).order('created_at', { ascending: false }).limit(300),
      ])
      if (profileError) throw profileError
      if (feedbackError) throw feedbackError
      for (const profile of profiles ?? []) {
        formalProfiles.push({ email: profile.email, pb: profile.pb,
          recentFeedback: (feedback ?? []).filter(row => row.student_id === profile.id).slice(0, 2) as RosterFeedback[] })
      }
    }
  }
  return {
    seasons, selectedSeasonId, access, courses: buildCoachRosterCourses({
      seasonId: season.id, courses: visibleCourses, ownCourseIds: [...visibleIds], registrations: scopedRegistrations,
      ownDetails, formalProfiles, allowFormalAccess,
    }),
  }
}
