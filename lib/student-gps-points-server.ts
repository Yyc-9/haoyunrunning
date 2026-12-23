import 'server-only'

import { missingSchema } from '@/lib/point-redemption-server'
import { STUDENT_GPS_CHECKIN_POINTS, gpsPointsFromRows } from '@/lib/student-gps-points'
import { supabaseAdmin } from '@/lib/supabase-server'

export async function gpsPointsByStudent() {
  const totals = new Map<string, number>()
  if (!supabaseAdmin) return { totals, ledgerReady: false }
  const { data, error } = await supabaseAdmin
    .from('student_gps_checkin_points')
    .select('student_id, points')
  if (error) {
    if (missingSchema(error)) return { totals, ledgerReady: false }
    throw error
  }
  for (const row of data ?? []) {
    const studentId = String(row.student_id || '')
    if (!studentId) continue
    totals.set(studentId, (totals.get(studentId) ?? 0) + gpsPointsFromRows([row]))
  }
  return { totals, ledgerReady: true }
}

export async function gpsPointsForStudent(studentId: string) {
  if (!supabaseAdmin || !studentId) return { points: 0, ledgerReady: false }
  const { data, error } = await supabaseAdmin
    .from('student_gps_checkin_points')
    .select('points')
    .eq('student_id', studentId)
  if (error) {
    if (missingSchema(error)) return { points: 0, ledgerReady: false }
    throw error
  }
  return { points: gpsPointsFromRows(data ?? []), ledgerReady: true }
}

export async function studentCourseCheckinExists(input: {
  enrollmentId: string
  courseSeasonCourseId: string
  sessionDate: string
}) {
  if (!supabaseAdmin) return false
  const { data, error } = await supabaseAdmin
    .from('student_course_checkins')
    .select('id')
    .eq('enrollment_id', input.enrollmentId)
    .eq('course_season_course_id', input.courseSeasonCourseId)
    .eq('session_date', input.sessionDate)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

/** Awards 1 point for a newly created check-in. Historical rows are not backfilled. */
export async function awardStudentGpsCheckinPoint(input: {
  studentId: string
  enrollmentId: string
  courseSeasonCourseId: string
  sessionDate: string
}) {
  if (!supabaseAdmin) return { awarded: false, ledgerReady: false }
  const { error } = await supabaseAdmin.from('student_gps_checkin_points').insert({
    student_id: input.studentId,
    enrollment_id: input.enrollmentId,
    course_season_course_id: input.courseSeasonCourseId,
    session_date: input.sessionDate,
    points: STUDENT_GPS_CHECKIN_POINTS,
  })
  if (!error) return { awarded: true, ledgerReady: true }
  if (missingSchema(error)) return { awarded: false, ledgerReady: false }
  if (error.code === '23505' || /duplicate|unique/i.test(error.message || '')) {
    return { awarded: false, ledgerReady: true }
  }
  throw error
}
