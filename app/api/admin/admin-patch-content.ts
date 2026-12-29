import { NextResponse } from 'next/server'
import {
  json,
  cleanText,
  normalizeAdminCoachProfile,
  type AdminPatchBody,
} from '@/app/api/admin/admin-shared'
import { supabaseAdmin } from '@/lib/supabase-server'
import { revalidateTag } from 'next/cache'
import { allCourses } from '@/lib/goodluck-data'
import { coachPublicProfilesFromRows, getDefaultCourseCoachKeys, type CoachPublicProfileRow } from '@/lib/coach-profiles'
import { applyCourseSeasonToContent } from '@/lib/course-seasons'
import { getCourseSeasons } from '@/lib/course-seasons-server'
import { applyCourseOverrides } from '@/lib/managed-courses'
import {
  normalizeActivities,
  normalizeAboutContent,
  normalizeAchievementsContent,
  normalizeAnniversaryContent,
  normalizeBrandContent,
  normalizeCourseOverrides,
  normalizeCoursesPageContent,
  normalizeHeroSlides,
  normalizeHomeContent,
  normalizePageMedia,
  normalizeSeasonalUpdate,
  normalizeTeamContent,
  normalizeTestimonialsContent,
  siteContentFromRows,
} from '@/lib/site-content'

type AdminActor = { user: { id: string }; adminProfile: { id: string } }

export async function handleContentPatch(auth: AdminActor, body: AdminPatchBody): Promise<NextResponse | null> {
  if (body.action === 'save_coach_public_profile') {
    const coachKey = cleanText(body.coachKey)
    if (!/^[A-Za-z0-9-]{1,80}$/.test(coachKey)) {
      return json({ error: '教練資料識別碼無效。' }, { status: 400 })
    }
    const value = normalizeAdminCoachProfile(body.value)
    if (!value) {
      return json({ error: '請填寫教練姓名，並確認照片網址格式正確。' }, { status: 400 })
    }

    const { data: profile, error } = await supabaseAdmin!
      .from('coach_public_profiles')
      .upsert({ coach_key: coachKey, ...value }, { onConflict: 'coach_key' })
      .select('coach_key')
      .single()
    if (error || !profile) {
      return json({ error: error?.message || '教練公開資料儲存失敗。' }, { status: 500 })
    }
    return json({ profile, message: '團隊陣容資料已更新並發布。' })
  }

  if (body.action === 'save_site_content' || body.action === 'save_site_contents') {
    const entries = 'entries' in body ? body.entries : 'section' in body ? [{ section: body.section, value: body.value }] : undefined
    if (!Array.isArray(entries) || !entries.length || entries.length > 14 || entries.some((entry) => !entry || typeof entry !== 'object') || new Set(entries.map((entry) => entry.section)).size !== entries.length) return json({ error: '內容區塊清單無效。' }, { status: 400 })
    const rows: Array<{ key: string; value: unknown; updated_by: string }> = []
    for (const entry of entries) {
      const section = cleanText(entry.section)
      let value: unknown

      if (section === 'hero_slides') {
        const normalized = normalizeHeroSlides(entry.value)
        if (!Array.isArray(entry.value) || normalized.length !== entry.value.length) {
          return json({ error: '輪播圖片資料不完整，請重新選擇圖片。' }, { status: 400 })
        }
        value = normalized
      } else if (section === 'home_activities') {
        const normalized = normalizeActivities(entry.value)
        if (!Array.isArray(entry.value) || normalized.length !== entry.value.length) {
          return json({ error: '請填寫每一則活動的名稱與說明；連結可留空，填寫時請使用有效的網址。' }, { status: 400 })
        }
        value = normalized
      } else if (section === 'seasonal_update') {
        const normalized = normalizeSeasonalUpdate(entry.value)
        if (normalized.active && (!normalized.title || !normalized.summary)) {
          return json({ error: '顯示季度資訊前，請先填寫標題與摘要。' }, { status: 400 })
        }
        value = normalized
      } else if (section === 'course_overrides') {
        const validSlugs = new Set(allCourses.map((course) => course.slug))
        value = Object.fromEntries(
          Object.entries(normalizeCourseOverrides(entry.value)).filter(([slug]) => validSlugs.has(slug))
        )
      } else if (section === 'brand_content') {
        value = normalizeBrandContent(entry.value)
      } else if (section === 'home_content') {
        value = normalizeHomeContent(entry.value)
      } else if (section === 'about_content') {
        value = normalizeAboutContent(entry.value)
      } else if (section === 'courses_page_content') {
        value = normalizeCoursesPageContent(entry.value)
      } else if (section === 'testimonials_content') {
        value = normalizeTestimonialsContent(entry.value)
      } else if (section === 'team_content') {
        value = normalizeTeamContent(entry.value)
      } else if (section === 'achievements_content') {
        value = normalizeAchievementsContent(entry.value)
      } else if (section === 'anniversary_content') {
        value = normalizeAnniversaryContent(entry.value)
      } else if (section === 'page_media') {
        value = normalizePageMedia(entry.value)
      } else {
        return json({ error: '網站內容區塊無效。' }, { status: 400 })
      }

      rows.push({ key: section, value, updated_by: auth.user.id })
    }

    const { data: content, error } = await supabaseAdmin!
      .from('site_content')
      .upsert(rows, { onConflict: 'key' })
      .select('key, value, updated_at')

    if (error || !content) {
      return json({ error: error?.message || '網站內容儲存失敗。' }, { status: 500 })
    }

    revalidateTag('site-content')
    if (rows.some((row) => row.key === 'hero_slides')) revalidateTag('home-hero-slides')

    const { data: contentRows, error: contentRowsError } = await supabaseAdmin!
      .from('site_content')
      .select('key, value')
      .in('key', ['hero_slides', 'home_activities', 'seasonal_update', 'course_overrides', 'brand_content', 'home_content', 'about_content', 'courses_page_content', 'testimonials_content', 'team_content', 'achievements_content', 'anniversary_content', 'page_media'])

    if (contentRowsError) {
      return json({ error: contentRowsError.message || '內容已儲存，但重新讀取失敗。' }, { status: 500 })
    }

    const { data: coachRows, error: coachRowsError } = await supabaseAdmin!
      .from('coach_public_profiles')
      .select('*')
    if (coachRowsError) {
      return json({ error: coachRowsError.message || '內容已儲存，但教練資料重新讀取失敗。' }, { status: 500 })
    }

    const seasons = await getCourseSeasons()
    const publicCoachProfiles = coachPublicProfilesFromRows(coachRows as CoachPublicProfileRow[] | null)
    const siteContent = {
      ...applyCourseSeasonToContent(
        siteContentFromRows(contentRows),
        seasons.find((season) => season.isCurrent) ?? null
      ),
      coachProfiles: publicCoachProfiles,
    }
    const courses = applyCourseOverrides(siteContent.courseOverrides, { includeInactive: true, coachProfiles: publicCoachProfiles }).map((course) => ({
      slug: course.slug,
      name: course.name,
      weekday: course.weekday,
      location: course.location,
      period: course.period,
      classTime: course.classTime,
      meetingPoint: course.meetingPoint,
      feeNote: course.feeNote,
      campaignLabel: course.campaignLabel,
      slogan: course.slogan,
      targetAudience: course.targetAudience,
      focus: course.focus,
      benefits: course.benefits,
      trainingItems: course.trainingItems,
      suitableFor: course.suitableFor,
      enrollmentNote: course.enrollmentNote,
      signupUrl: course.signupUrl || '',
      coachKeys: siteContent.courseOverrides[course.slug]?.coachKeys
        ?? getDefaultCourseCoachKeys(course.slug),
    }))

    return json({ content, siteContent, courses, message: '網站內容已儲存並同步發布。' })
  }
  return null
}
