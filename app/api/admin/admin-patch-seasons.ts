import { NextResponse } from 'next/server'
import {
  json,
  cleanText,
  type AdminPatchBody,
} from '@/app/api/admin/admin-shared'
import { supabaseAdmin } from '@/lib/supabase-server'
import { questionConfigError } from '@/lib/course-registration-question'
import { courseBillingInputError } from '@/lib/admin-course-validation'
import { allCourses } from '@/lib/goodluck-data'
import { getDefaultCourseCoachKeys } from '@/lib/coach-profiles'
import { nextCourseSeasonIdentity, type CourseSeasonStatus } from '@/lib/course-seasons'
import { defaultCourseBillingConfig, normalizeCourseBillingConfig } from '@/lib/course-pricing'
import { courseDataWithDisplayOrder, normalizeDisplayOrder } from '@/lib/course-sort'
import { normalizeScheduleBadge, scheduleBadgeWrittenToDatabase } from '@/lib/schedule-badge'
import { normalizeCourseOverrides } from '@/lib/site-content'

type AdminActor = { user: { id: string }; adminProfile: { id: string } }

export async function handleSeasonPatch(auth: AdminActor, body: AdminPatchBody): Promise<NextResponse | null> {
  if (body.action === 'save_season_course') {
    const seasonId = cleanText(body.seasonId)
    const courseSlug = cleanText(body.courseSlug)
    const capacity = Number(body.capacity)
    const questionError = questionConfigError((body.value as Record<string, unknown> | null)?.registrationQuestion)
    if (questionError) return json({ error: questionError }, { status: 400 })
    const normalized = normalizeCourseOverrides({ [courseSlug]: body.value })[courseSlug]

    if (!seasonId || !/^[a-z0-9-]{1,120}$/.test(courseSlug) || !normalized) {
      return json({ error: '季度或課程資料無效。' }, { status: 400 })
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      return json({ error: '班級名額必須是 1 至 500 之間的整數。' }, { status: 400 })
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(normalized.startTime || '')) {
      return json({ error: '請設定有效的課程開始時間，才能進行教練到課簽到。' }, { status: 400 })
    }

    const { data: season, error: seasonError } = await supabaseAdmin!
      .from('course_seasons')
      .select('code, is_current')
      .eq('id', seasonId)
      .single()
    if (seasonError || !season) {
      return json({ error: seasonError?.message || '找不到這個季度。' }, { status: 404 })
    }
    const { data: existingCourse, error: existingCourseError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('id, course_data')
      .eq('season_id', seasonId)
      .eq('course_slug', courseSlug)
      .maybeSingle()
    if (existingCourseError || !existingCourse) {
      return json({ error: existingCourseError?.message || '找不到這一季的課程。' }, { status: 404 })
    }
    const baseCourse = allCourses.find((course) => course.slug === courseSlug)
      ?? allCourses.find((course) => course.slug === normalized.templateSlug)
    const billingError = courseBillingInputError(body.billingConfig)
    if (billingError) return json({ error: billingError }, { status: 400 })
    const billingConfig = normalizeCourseBillingConfig(
      body.billingConfig,
      defaultCourseBillingConfig({
        period: String(normalized.period || baseCourse?.period || ''),
        weekday: String(normalized.weekday || baseCourse?.weekday || ''),
      }, season.code)
    )
    if (season.is_current && (!billingConfig.scheduleReady || billingConfig.sessionDates.length === 0)) {
      return json({ error: '前台招生季度必須先完成實際收費課次設定。' }, { status: 400 })
    }

    const storedBadge = normalizeScheduleBadge((existingCourse.course_data as { scheduleBadge?: unknown } | null)?.scheduleBadge)
    const writtenBadge = scheduleBadgeWrittenToDatabase(normalized.scheduleBadge, storedBadge, process.env.VERCEL_ENV)
    if (writtenBadge) normalized.scheduleBadge = writtenBadge
    else delete normalized.scheduleBadge
    const storedOrder = normalizeDisplayOrder((existingCourse.course_data as { displayOrder?: unknown } | null)?.displayOrder)
    if (storedOrder === undefined) delete normalized.displayOrder
    else normalized.displayOrder = storedOrder

    const { data: seasonCourse, error } = await supabaseAdmin!
      .from('course_season_courses')
      .upsert({
        season_id: seasonId,
        course_slug: courseSlug,
        course_data: normalized,
        capacity,
        billing_config: billingConfig,
        start_time: normalized.startTime,
        time_zone: 'Asia/Taipei',
      }, { onConflict: 'season_id,course_slug' })
      .select('id, season_id, course_slug, course_data, capacity, billing_config')
      .single()

    if (error || !seasonCourse) {
      return json({ error: error?.message || '季度課程儲存失敗。' }, { status: 500 })
    }

    return json({ seasonCourse, message: '已儲存到這一季；若為當前招生季度，前台也已同步。' })
  }

  if (body.action === 'save_course_display_order') {
    const seasonId = cleanText(body.seasonId)
    const orders = Array.isArray(body.orders) ? body.orders.slice(0, 100) : []
    const normalizedOrders = orders.flatMap((item) => {
      const courseSlug = cleanText(item?.courseSlug)
      const displayOrder = normalizeDisplayOrder(item?.displayOrder)
      return /^[a-z0-9-]{1,120}$/.test(courseSlug) && displayOrder !== undefined ? [{ courseSlug, displayOrder }] : []
    })
    if (!seasonId || !normalizedOrders.length || normalizedOrders.length !== orders.length || new Set(normalizedOrders.map((item) => item.courseSlug)).size !== normalizedOrders.length) {
      return json({ error: '課表順序資料無效。' }, { status: 400 })
    }
    const { data: rows, error: rowsError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('id, course_slug, course_data')
      .eq('season_id', seasonId)
    if (rowsError) return json({ error: rowsError.message }, { status: 500 })
    const bySlug = new Map((rows ?? []).map((row) => [row.course_slug, row]))
    if (normalizedOrders.some((item) => !bySlug.has(item.courseSlug))) {
      return json({ error: '找不到要調整順序的課程。' }, { status: 404 })
    }
    const displayOrders = []
    for (const item of normalizedOrders) {
      const row = bySlug.get(item.courseSlug)
      const courseData = row ? courseDataWithDisplayOrder(row.course_data, item.displayOrder) : null
      if (!row || !courseData) return json({ error: '課表順序資料無效。' }, { status: 400 })
      const { data, error } = await supabaseAdmin!
        .from('course_season_courses')
        .update({ course_data: courseData })
        .eq('id', row.id)
        .select('season_id, course_slug, course_data')
        .single()
      if (error || !data) return json({ error: error?.message || '課表順序儲存失敗。' }, { status: 500 })
      displayOrders.push(data)
    }
    return json({ displayOrders, message: '課表顯示順序已儲存，前台課表會依這個順序排列。' })
  }

  if (body.action === 'create_season_course') {
    const seasonId = cleanText(body.seasonId)
    const templateSlug = cleanText(body.templateSlug)
    const name = cleanText(body.name).slice(0, 180)
    const template = allCourses.find((course) => course.slug === templateSlug)
    if (!seasonId || !template || !name) {
      return json({ error: '請選擇版型並填寫新課程名稱。' }, { status: 400 })
    }

    const [{ data: season, error: seasonError }, { data: existingCourses, error: coursesError }] = await Promise.all([
      supabaseAdmin!.from('course_seasons').select('id, code').eq('id', seasonId).maybeSingle(),
      supabaseAdmin!.from('course_season_courses').select('course_slug').eq('season_id', seasonId),
    ])
    if (seasonError || !season) return json({ error: seasonError?.message || '找不到這個季度。' }, { status: 404 })
    if (coursesError) return json({ error: coursesError.message }, { status: 500 })

    const usedSlugs = new Set((existingCourses ?? []).map((course) => course.course_slug))
    let courseSlug = template.slug
    let suffix = 2
    while (usedSlugs.has(courseSlug)) {
      courseSlug = `${template.slug}-${suffix}`
      suffix += 1
    }
    const courseData = normalizeCourseOverrides({
      [courseSlug]: {
        active: false,
        templateSlug: template.slug,
        name,
        weekday: template.weekday,
        location: template.location,
        period: template.period,
        classTime: template.classTime,
        meetingPoint: template.meetingPoint,
        feeNote: template.feeNote,
        campaignLabel: template.campaignLabel,
        slogan: template.slogan,
        targetAudience: template.targetAudience,
        focus: template.focus,
        benefits: template.benefits,
        suitableFor: template.suitableFor,
        enrollmentNote: template.enrollmentNote,
        signupUrl: `/courses/${courseSlug}/register`,
        coachKeys: getDefaultCourseCoachKeys(template.slug),
      },
    })[courseSlug]
    const billingConfig = {
      ...defaultCourseBillingConfig(template, season.code),
      scheduleReady: false,
      sessionDates: [],
    }
    const { data: seasonCourse, error } = await supabaseAdmin!
      .from('course_season_courses')
      .insert({
        season_id: seasonId,
        course_slug: courseSlug,
        course_data: courseData,
        capacity: 40,
        billing_config: billingConfig,
      })
      .select('id, season_id, course_slug, course_data, capacity, billing_config')
      .single()
    if (error || !seasonCourse) return json({ error: error?.message || '新增季度課程失敗。' }, { status: 500 })
    return json({ seasonCourse, message: `已新增「${name}」；完成日期、教練與計價後再開啟對外顯示。` })
  }

  if (body.action === 'duplicate_season_course') {
    const seasonId = cleanText(body.seasonId)
    const sourceSlug = cleanText(body.courseSlug)
    if (!seasonId || !/^[a-z0-9-]{1,120}$/.test(sourceSlug)) {
      return json({ error: '季度或來源課程無效。' }, { status: 400 })
    }
    const [{ data: source, error: sourceError }, { data: existingCourses, error: coursesError }] = await Promise.all([
      supabaseAdmin!
        .from('course_season_courses')
        .select('course_slug, course_data, capacity, billing_config')
        .eq('season_id', seasonId)
        .eq('course_slug', sourceSlug)
        .maybeSingle(),
      supabaseAdmin!.from('course_season_courses').select('course_slug').eq('season_id', seasonId),
    ])
    if (sourceError || !source) return json({ error: sourceError?.message || '找不到要複製的課程。' }, { status: 404 })
    if (coursesError) return json({ error: coursesError.message }, { status: 500 })
    const usedSlugs = new Set((existingCourses ?? []).map((course) => course.course_slug))
    let suffix = 2
    let courseSlug = `${sourceSlug}-${suffix}`
    while (usedSlugs.has(courseSlug)) {
      suffix += 1
      courseSlug = `${sourceSlug}-${suffix}`
    }
    const sourceData = normalizeCourseOverrides({ [sourceSlug]: source.course_data })[sourceSlug] ?? {}
    const courseData = normalizeCourseOverrides({
      [courseSlug]: {
        ...sourceData,
        active: false,
        templateSlug: sourceData.templateSlug || allCourses.find((course) => course.slug === sourceSlug)?.slug,
        name: `${sourceData.name || sourceSlug}（複本）`,
        signupUrl: `/courses/${courseSlug}/register`,
      },
    })[courseSlug]
    if (courseData) delete courseData.displayOrder
    const { data: seasonCourse, error } = await supabaseAdmin!
      .from('course_season_courses')
      .insert({
        season_id: seasonId,
        course_slug: courseSlug,
        course_data: courseData,
        capacity: source.capacity,
        billing_config: {
          ...(source.billing_config && typeof source.billing_config === 'object' ? source.billing_config : {}),
          scheduleReady: false,
          sessionDates: [],
        },
      })
      .select('id, season_id, course_slug, course_data, capacity, billing_config')
      .single()
    if (error || !seasonCourse) return json({ error: error?.message || '複製課程失敗。' }, { status: 500 })
    return json({ seasonCourse, message: '課程複本已建立；完成設定前不會顯示於前台。' })
  }

  if (body.action === 'delete_season_course') {
    const seasonId = cleanText(body.seasonId)
    const courseSlug = cleanText(body.courseSlug)
    if (!seasonId || !/^[a-z0-9-]{1,120}$/.test(courseSlug)) {
      return json({ error: '季度或課程資料無效。' }, { status: 400 })
    }
    const { data: offering, error: offeringError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('id, course_data')
      .eq('season_id', seasonId)
      .eq('course_slug', courseSlug)
      .maybeSingle()
    if (offeringError || !offering) return json({ error: offeringError?.message || '找不到要移除的課程。' }, { status: 404 })

    const [enrollmentResult, attendanceResult, cancellationResult, makeupResult] = await Promise.all([
      supabaseAdmin!.from('signup_leads').select('id', { count: 'exact', head: true }).eq('course_season_course_id', offering.id),
      supabaseAdmin!.from('course_attendance_records').select('id', { count: 'exact', head: true }).eq('course_season_course_id', offering.id),
      supabaseAdmin!.from('course_session_cancellations').select('id', { count: 'exact', head: true }).eq('course_season_course_id', offering.id),
      supabaseAdmin!.from('course_makeup_requests').select('id', { count: 'exact', head: true }).or(`original_course_season_course_id.eq.${offering.id},target_course_season_course_id.eq.${offering.id}`),
    ])
    const dependencyError = [enrollmentResult.error, attendanceResult.error, cancellationResult.error, makeupResult.error].find(Boolean)
    if (dependencyError) return json({ error: dependencyError.message || '無法確認課程是否已有資料。' }, { status: 500 })
    if (
      (enrollmentResult.count ?? 0)
      + (attendanceResult.count ?? 0)
      + (cancellationResult.count ?? 0)
      + (makeupResult.count ?? 0)
      > 0
    ) {
      return json({ error: '這門課已有報名、點名、停課或補課資料，不能刪除；請改為關閉對外顯示。' }, { status: 409 })
    }

    const { error: auditError } = await supabaseAdmin!.from('course_catalog_audit_log').insert({
      actor_profile_id: auth.user.id,
      action: 'delete_empty_course_authorized',
      season_id: seasonId,
      course_slug: courseSlug,
      snapshot: offering.course_data ?? {},
    })
    if (auditError) return json({ error: auditError.message || '無法建立刪除稽核記錄。' }, { status: 500 })
    const { error } = await supabaseAdmin!.from('course_season_courses').delete().eq('id', offering.id)
    if (error) return json({ error: error.message || '移除課程失敗。' }, { status: 500 })
    return json({ message: '空白課程已移除，其他季度與既有資料不受影響。' })
  }

  if (body.action === 'delete_course_season') {
    const seasonId = cleanText(body.seasonId)
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seasonId)) {
      return json({ error: '季度資料無效。' }, { status: 400 })
    }
    const { data, error } = await supabaseAdmin!.rpc('delete_empty_course_season', {
      p_season_id: seasonId,
      p_actor_profile_id: auth.user.id,
    })
    if (error) {
      const status = error.code === 'P0002' ? 404 : ['P0001', '23503'].includes(error.code) ? 409 : 500
      return json({ error: error.code === 'PGRST202' ? '季度刪除功能尚待資料庫更新，請稍後再試；目前未刪除任何資料。' : error.message }, { status })
    }
    return json({ ...data, message: '空白季度及其課程設定已刪除，其他季度與歷史資料不受影響。' })
  }

  if (body.action === 'create_next_course_season') {
    const sourceSeasonId = cleanText(body.sourceSeasonId)
    const { data: sourceSeason, error: sourceError } = await supabaseAdmin!
      .from('course_seasons')
      .select('id, code, name')
      .eq('id', sourceSeasonId)
      .single()

    if (sourceError || !sourceSeason) {
      return json({ error: sourceError?.message || '找不到要複製的季度。' }, { status: 404 })
    }

    const identity = nextCourseSeasonIdentity(sourceSeason.code)
    const { data: existing } = await supabaseAdmin!
      .from('course_seasons')
      .select('id')
      .eq('code', identity.code)
      .maybeSingle()

    if (existing) {
      return json({ error: `${identity.name} 已經存在，請直接切換管理。` }, { status: 409 })
    }

    const { data: newSeason, error: seasonError } = await supabaseAdmin!
      .from('course_seasons')
      .insert({
        code: identity.code,
        name: identity.name,
        status: 'draft',
        is_current: false,
        created_by: auth.user.id,
      })
      .select('id, code, name')
      .single()

    if (seasonError || !newSeason) {
      return json({ error: seasonError?.message || '建立下一季失敗。' }, { status: 500 })
    }

    const { data: sourceCourses, error: sourceCoursesError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('course_slug, course_data, capacity, billing_config')
      .eq('season_id', sourceSeasonId)

    if (sourceCoursesError) {
      await supabaseAdmin!.from('course_seasons').delete().eq('id', newSeason.id)
      return json({ error: sourceCoursesError.message || '讀取上一季課程失敗。' }, { status: 500 })
    }

    const copiedCourses = (sourceCourses ?? []).map((course) => ({
      season_id: newSeason.id,
      course_slug: course.course_slug,
      course_data: course.course_data,
      capacity: course.capacity,
      billing_config: {
        ...(course.billing_config && typeof course.billing_config === 'object' ? course.billing_config : {}),
        scheduleReady: false,
        sessionDates: [],
      },
    }))

    if (copiedCourses.length > 0) {
      const { error: copyError } = await supabaseAdmin!.from('course_season_courses').insert(copiedCourses)
      if (copyError) {
        await supabaseAdmin!.from('course_seasons').delete().eq('id', newSeason.id)
        return json({ error: copyError.message || '複製課程失敗。' }, { status: 500 })
      }
    }

    return json({ season: newSeason, message: `${identity.name} 已建立為草稿，來源季度資料仍完整保留。` })
  }

  if (body.action === 'activate_course_season') {
    const seasonId = cleanText(body.seasonId)
    if (!seasonId) return json({ error: '缺少季度 ID。' }, { status: 400 })

    const { data: seasonCourses, error: seasonCoursesError } = await supabaseAdmin!
      .from('course_season_courses')
      .select('course_slug, course_data, billing_config')
      .eq('season_id', seasonId)
    if (seasonCoursesError) return json({ error: seasonCoursesError.message }, { status: 500 })
    const activeCourses = (seasonCourses ?? []).filter((course) => {
      const override = normalizeCourseOverrides({ [course.course_slug]: course.course_data })[course.course_slug]
      return override?.active !== false
    })
    if (activeCourses.length === 0) {
      return json({ error: '請先建立並開啟至少一門對外顯示的課程。' }, { status: 409 })
    }
    const incompleteCourses = activeCourses.filter((course) => {
      const billing = course.billing_config && typeof course.billing_config === 'object'
        ? course.billing_config as { scheduleReady?: unknown; sessionDates?: unknown }
        : {}
      return billing.scheduleReady !== true || !Array.isArray(billing.sessionDates) || billing.sessionDates.length === 0
    })
    if (incompleteCourses.length > 0) {
      return json({ error: `還有 ${incompleteCourses.length} 門對外課程未完成實際收費課次，不能切換前台招生。` }, { status: 409 })
    }

    const { data: season, error } = await supabaseAdmin!.rpc('activate_course_season', { p_season_id: seasonId })
    if (error || !season) {
      return json({ error: error?.message || '切換前台招生季度失敗。' }, { status: 500 })
    }
    return json({ season, message: '前台訓練課程、日程表與報名頁已切換到新季度。' })
  }

  if (body.action === 'update_course_season_status') {
    const seasonId = cleanText(body.seasonId)
    const status = cleanText(body.status) as CourseSeasonStatus
    const allowedStatuses = new Set<CourseSeasonStatus>(['draft', 'enrolling', 'active', 'completed', 'archived'])
    if (!seasonId || !allowedStatuses.has(status)) {
      return json({ error: '季度狀態無效。' }, { status: 400 })
    }

    const { data: current } = await supabaseAdmin!.from('course_seasons').select('is_current').eq('id', seasonId).single()
    if (current?.is_current && status === 'archived') {
      return json({ error: '請先將前台招生切換到其他季度，再封存這一季。' }, { status: 409 })
    }

    if (status === 'archived') {
      const { error: syncError } = await supabaseAdmin!.from('course_season_sync_sources')
        .update({ active: false, updated_at: new Date().toISOString() }).eq('season_id', seasonId)
      if (syncError) return json({ error: '無法停止季度同步，尚未封存。' }, { status: 500 })
    }

    const { data: season, error } = await supabaseAdmin!
      .from('course_seasons')
      .update({ status })
      .eq('id', seasonId)
      .select('id, code, name, status, is_current')
      .single()
    if (error || !season) {
      return json({ error: error?.message || '更新季度狀態失敗。' }, { status: 500 })
    }
    return json({ season, message: '季度狀態已更新，報名資料不會被刪除。' })
  }
  return null
}
