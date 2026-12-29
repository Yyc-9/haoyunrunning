'use client'

import { courseBillingInputError } from '@/lib/admin-course-validation'
import { useLanguage } from '@/app/language-context'
import { toEnglishWebsiteText } from '@/lib/english-website'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Award,
  BadgeInfo,
  CalendarRange,
  ExternalLink,
  FileText,
  GalleryHorizontalEnd,
  Home,
  ImageIcon,
  LayoutGrid,
  Megaphone,
  Save,
  ShoppingBag,
  Sparkles,
  Undo2,
  UsersRound,
} from 'lucide-react'
import { useAdminUnsavedChanges } from '@/lib/admin-unsaved-changes'
import { reconcileAdminDraft, mergeAdminFields } from '@/lib/admin-draft'
import { questionConfigError } from '@/lib/course-registration-question'
import { preferredCourseSeasonId, type CourseSeason, type CourseSeasonStatus } from '@/lib/course-seasons'
import { isLegacyCourseTargetAudience } from '@/lib/managed-courses'
import { collectStoredCourseText, storedClassTimes, storedMeetingPoints } from '@/lib/course-data-choices'
import { defaultCourseBillingConfig, type CourseBillingConfig } from '@/lib/course-pricing'
import type {
  AboutContent,
  AchievementsContent,
  AnniversaryContent,
  BrandContent,
  CourseOverride,
  CoursesPageContent,
  HomeActivity,
  HomeContent,
  PageMedia,
  SiteContent,
  TeamContent,
  TestimonialsContent,
} from '@/lib/site-content'
import type { CoachPublicProfile } from '@/lib/coach-profiles'
import { reconcileCourseField } from '@/lib/admin-course-edit-state'
import { courseDraft, uploadSiteImage, type CourseSummary } from '@/components/admin/admin-content-fields'
import { AdminContentManagerView } from '@/components/admin/AdminContentManagerView'

type AdminContentManagerProps = {
  content: SiteContent
  courses: CourseSummary[]
  seasons: CourseSeason[]
  scope?: 'content' | 'seasons'
  onBack?: () => void
  runAction: (id: string, action: Record<string, unknown>) => Promise<boolean>
}

type ContentMode = 'overview' | 'hero' | 'home' | 'activities' | 'schedule' | 'team' | 'seasons' | 'brand' | 'media' | 'about' | 'testimonials' | 'achievements' | 'anniversary' | 'courses'

export default function AdminContentManager({ content, courses, seasons, scope = 'content', onBack, runAction }: AdminContentManagerProps) {
  const { language } = useLanguage()
  const english = language === 'en'
  const displayText = (value: string) => english ? toEnglishWebsiteText(value) : value
  const [mode, setMode] = useState<ContentMode>(scope === 'seasons' ? 'seasons' : 'hero')
  const [slides, setSlides] = useState(content.heroSlides)
  const [activities, setActivities] = useState<HomeActivity[]>(content.activities)
  const [brand, setBrand] = useState<BrandContent>(content.brand)
  const [home, setHome] = useState<HomeContent>(content.home)
  const [about, setAbout] = useState<AboutContent>(content.about)
  const [coursesPage, setCoursesPage] = useState<CoursesPageContent>(content.coursesPage)
  const [testimonials, setTestimonials] = useState<TestimonialsContent>(content.testimonials)
  const [team, setTeam] = useState<TeamContent>(content.team)
  const [achievements, setAchievements] = useState<AchievementsContent>(content.achievements)
  const [anniversary, setAnniversary] = useState<AnniversaryContent>(content.anniversary)
  const [coachDrafts, setCoachDrafts] = useState<Record<string, CoachPublicProfile>>(content.coachProfiles)
  const [draggedCoach, setDraggedCoach] = useState<string | null>(null)
  const orderedCoachKeys = Object.keys(coachDrafts).sort((a, b) => {
    const order = team.coachOrder ?? []
    const rank = (key: string) => order.includes(key) ? order.indexOf(key) : order.length
    return rank(a) - rank(b)
  })
  function moveCoach(key: string, target: string) {
    const keys = [...orderedCoachKeys]
    const from = keys.indexOf(key)
    const to = keys.indexOf(target)
    if (from < 0 || to < 0 || from === to) return
    keys.splice(from, 1)
    keys.splice(to, 0, key)
    setTeam((current) => ({ ...current, coachOrder: keys }))
  }
  const [pageMedia, setPageMedia] = useState<PageMedia>(content.pageMedia)
  const currentSeason = seasons.find((season) => season.id === preferredCourseSeasonId(seasons)) ?? null
  const [selectedSeasonId, setSelectedSeasonId] = useState(currentSeason?.id ?? '')
  const [seasonOverrides, setSeasonOverrides] = useState<Record<string, Record<string, CourseOverride>>>(() =>
    Object.fromEntries(seasons.map((season) => [season.id, season.courseOverrides]))
  )
  const [seasonCapacities, setSeasonCapacities] = useState<Record<string, Record<string, number>>>(() =>
    Object.fromEntries(seasons.map((season) => [season.id, season.courseCapacities]))
  )
  const [seasonBillingConfigs, setSeasonBillingConfigs] = useState<Record<string, Record<string, CourseBillingConfig>>>(() =>
    Object.fromEntries(seasons.map((season) => [season.id, season.courseBillingConfigs]))
  )
  const initialSlug = currentSeason ? Object.keys(currentSeason.courseOverrides)[0] ?? '' : courses[0]?.slug ?? ''
  const initialTemplate = courses.find((course) => course.slug === initialSlug)
    ?? courses.find((course) => course.slug === currentSeason?.courseOverrides[initialSlug]?.templateSlug)
    ?? courses[0]
  const [selectedSlug, setSelectedSlug] = useState(initialSlug)
  const [draft, setDraft] = useState<CourseOverride>(() => initialTemplate ? courseDraft(initialTemplate, currentSeason?.courseOverrides[initialSlug] ?? content.courseOverrides[initialSlug]) : {})
  const [draftCapacity, setDraftCapacity] = useState(40)
  const [draftBilling, setDraftBilling] = useState<CourseBillingConfig>(() => currentSeason?.courseBillingConfigs[initialSlug] ?? defaultCourseBillingConfig())
  const classTimeChoices = useMemo(() => collectStoredCourseText([
    ...storedClassTimes,
    ...seasons.flatMap((season) => Object.values(season.courseOverrides).map((item) => item.classTime)),
    ...courses.map((course) => course.classTime),
    draft.classTime,
  ], 'time'), [courses, draft.classTime, seasons])
  const meetingPointChoices = useMemo(() => collectStoredCourseText([
    ...storedMeetingPoints,
    ...seasons.flatMap((season) => Object.values(season.courseOverrides).map((item) => item.meetingPoint)),
    ...courses.map((course) => course.meetingPoint),
    draft.meetingPoint,
  ]), [courses, draft.meetingPoint, seasons])
  const [isUploading, setIsUploading] = useState(false)
  const [localError, setLocalError] = useState('')
  const [courseMessage, setCourseMessage] = useState('')
  const [showNewCourse, setShowNewCourse] = useState(false)
  const [scheduleOrder, setScheduleOrder] = useState<Array<{ slug: string; name: string; weekday: string }> | null>(null)
  const [newCourseName, setNewCourseName] = useState('')
  const seasonActionBusy = useRef(false)
  const [seasonActionPending, setSeasonActionPending] = useState(false)
  const [newCourseTemplateSlug, setNewCourseTemplateSlug] = useState(courses[0]?.slug ?? '')

  const previousContentRef = useRef(content)
  useEffect(() => {
    const previous = previousContentRef.current
    previousContentRef.current = content
    setSlides((current) => reconcileAdminDraft(current, previous.heroSlides, content.heroSlides))
    setActivities((current) => reconcileAdminDraft(current, previous.activities, content.activities))
    setBrand((current) => reconcileAdminDraft(current, previous.brand, content.brand))
    setHome((current) => reconcileAdminDraft(current, previous.home, content.home))
    setAbout((current) => reconcileAdminDraft(current, previous.about, content.about))
    setCoursesPage((current) => reconcileAdminDraft(current, previous.coursesPage, content.coursesPage))
    setTestimonials((current) => reconcileAdminDraft(current, previous.testimonials, content.testimonials))
    setTeam((current) => JSON.stringify(current) === JSON.stringify(previous.team) ? content.team : current)
    setAchievements((current) => reconcileAdminDraft(current, previous.achievements, content.achievements))
    setAnniversary((current) => reconcileAdminDraft(current, previous.anniversary, content.anniversary))
    setCoachDrafts((current) => Object.fromEntries(Object.entries(content.coachProfiles).map(([key, profile]) => [key,
      current[key] && JSON.stringify(current[key]) !== JSON.stringify(previous.coachProfiles[key]) ? current[key] : profile,
    ])))
    setPageMedia((current) => reconcileAdminDraft(current, previous.pageMedia, content.pageMedia))
  }, [content])

  useEffect(() => {
    setSeasonOverrides(Object.fromEntries(seasons.map((season) => [season.id, season.courseOverrides])))
    setSeasonCapacities(Object.fromEntries(seasons.map((season) => [season.id, season.courseCapacities])))
    setSeasonBillingConfigs(Object.fromEntries(seasons.map((season) => [season.id, season.courseBillingConfigs])))
    setSelectedSeasonId((current) => seasons.some((season) => season.id === current) ? current : preferredCourseSeasonId(seasons))
  }, [seasons])

  const selectedSeason = useMemo(() => seasons.find((season) => season.id === selectedSeasonId) ?? null, [seasons, selectedSeasonId])
  useEffect(() => { setScheduleOrder(null) }, [selectedSeasonId])
  const courseOverrides = selectedSeason ? seasonOverrides[selectedSeason.id] ?? selectedSeason.courseOverrides : content.courseOverrides
  const seasonCourses = useMemo(() => Object.entries(courseOverrides).flatMap(([slug, override]) => {
    const base = courses.find((course) => course.slug === slug)
      ?? courses.find((course) => course.slug === override.templateSlug)
      ?? courses[0]
    if (!base) return []
    return [{
      ...base,
      slug,
      name: override.name || base.name,
      weekday: override.weekday || base.weekday,
      location: override.location || base.location,
      period: override.period || base.period,
      classTime: override.classTime || base.classTime,
      meetingPoint: override.meetingPoint || base.meetingPoint,
      feeNote: override.feeNote || base.feeNote,
      campaignLabel: override.campaignLabel || base.campaignLabel,
      slogan: override.slogan || base.slogan,
      targetAudience: override.targetAudience && !isLegacyCourseTargetAudience(override.targetAudience)
        ? override.targetAudience
        : base.targetAudience,
      focus: override.focus || base.focus,
      benefits: override.benefits?.length ? override.benefits : base.benefits,
      trainingItems: override.trainingItems ?? base.trainingItems,
      suitableFor: override.suitableFor?.length ? override.suitableFor : base.suitableFor,
      enrollmentNote: override.enrollmentNote ?? base.enrollmentNote,
      signupUrl: override.signupUrl || `/courses/${slug}/register`,
      coachKeys: override.coachKeys?.length ? override.coachKeys : base.coachKeys,
      displayOrder: override.displayOrder,
    }]
  }), [courseOverrides, courses])
  const selectedCourse = useMemo(() => seasonCourses.find((course) => course.slug === selectedSlug), [seasonCourses, selectedSlug])
  useEffect(() => {
    if (selectedCourse || seasonCourses.length === 0) return
    setSelectedSlug(seasonCourses[0].slug)
  }, [seasonCourses, selectedCourse])
  const courseSnapshotRef = useRef<{ key: string; draft: CourseOverride; capacity: number; billing: CourseBillingConfig } | null>(null)
  useEffect(() => {
    if (!selectedCourse) return
    const key = `${selectedSeason?.id ?? ''}:${selectedCourse.slug}`
    const nextDraft = courseDraft(selectedCourse, courseOverrides[selectedCourse.slug])
    const nextCapacity = selectedSeason ? seasonCapacities[selectedSeason.id]?.[selectedCourse.slug] ?? 40 : 40
    const nextBilling = selectedSeason
      ? seasonBillingConfigs[selectedSeason.id]?.[selectedCourse.slug] ?? defaultCourseBillingConfig(selectedCourse, selectedSeason.code)
      : defaultCourseBillingConfig(selectedCourse)
    const previous = courseSnapshotRef.current
    const switched = !previous || previous.key !== key
    setDraft((current) => reconcileCourseField(current, previous?.draft, nextDraft, !switched))
    setDraftCapacity((current) => reconcileCourseField(current, previous?.capacity, nextCapacity, !switched))
    setDraftBilling((current) => reconcileCourseField(current, previous?.billing, nextBilling, !switched))
    courseSnapshotRef.current = { key, draft: nextDraft, capacity: nextCapacity, billing: nextBilling }
  }, [courseOverrides, seasonBillingConfigs, seasonCapacities, selectedCourse, selectedSeason])

  const contentDirty = JSON.stringify([slides, activities, brand, home, about, coursesPage, testimonials, team, achievements, anniversary, coachDrafts, pageMedia]) !== JSON.stringify([content.heroSlides, content.activities, content.brand, content.home, content.about, content.coursesPage, content.testimonials, content.team, content.achievements, content.anniversary, content.coachProfiles, content.pageMedia])
  const courseDirty = Boolean(selectedCourse && selectedSeason && (JSON.stringify(draft) !== JSON.stringify(courseDraft(selectedCourse, courseOverrides[selectedCourse.slug])) || draftCapacity !== (seasonCapacities[selectedSeason.id]?.[selectedCourse.slug] ?? 40) || JSON.stringify(draftBilling) !== JSON.stringify(seasonBillingConfigs[selectedSeason.id]?.[selectedCourse.slug] ?? defaultCourseBillingConfig(selectedCourse, selectedSeason.code))))
  useAdminUnsavedChanges(scope === 'content' ? contentDirty : courseDirty)

  const allModes = [
    { id: 'overview' as const, label: '內容總覽', description: '查看可管理區域', destination: '全站', icon: LayoutGrid },
    { id: 'hero' as const, label: '首頁輪播', description: '圖片與排序', destination: '首頁首屏輪播', icon: GalleryHorizontalEnd },
    { id: 'home' as const, label: '首頁文案', description: '近期報名與課程預覽', destination: '首頁近期報名、課程預覽', icon: Home },
    { id: 'activities' as const, label: '活動入口', description: '報名與活動連結', destination: '首頁近期報名入口', icon: Megaphone },
    { id: 'schedule' as const, label: '訓練日程頁', description: '首屏、加入流程與常見問題', destination: '完整訓練日程頁', icon: CalendarRange },
    { id: 'team' as const, label: '團隊與教練照片', description: '課程頭像、團隊照與介紹', destination: '課程詳情與團隊陣容頁面', icon: UsersRound },
    { id: 'seasons' as const, label: '季度設定', description: '切換、複製與歷史資料', destination: '課程、日程表、報名與歷史報表', icon: CalendarRange },
    { id: 'brand' as const, label: '品牌與聯絡', description: '頁尾 Logo、社群與聯絡', destination: '頁尾與聯絡入口', icon: BadgeInfo },
    { id: 'media' as const, label: '商店與週年', description: '主視覺與商店文案', destination: '商店與週年活動頁', icon: ImageIcon },
    { id: 'about' as const, label: '關於我們', description: '品牌故事與對象', destination: '關於我們完整頁面', icon: Sparkles },
    { id: 'testimonials' as const, label: '學員見證', description: '首屏、影片與成長路徑', destination: '學員見證完整頁面', icon: FileText },
    { id: 'achievements' as const, label: '榮耀徽章', description: '系列文案與圖片', destination: '榮耀徽章完整頁面', icon: Award },
    { id: 'anniversary' as const, label: '週年活動', description: '活動文案與報名提示', destination: '週年活動頁', icon: Sparkles },
    { id: 'courses' as const, label: '課程資料', description: '班級日期與內容', destination: '首頁、日程表、課程詳情與網站報名表', icon: ShoppingBag },
  ]
  const modes = allModes.filter((item) => scope === 'seasons'
    ? item.id === 'seasons' || item.id === 'courses'
    : item.id !== 'seasons' && item.id !== 'courses')
  const activeMode = modes.find((item) => item.id === mode) ?? modes[0]
  const groupedModes = (scope === 'seasons'
    ? [
        { label: '季度與課程', ids: ['seasons', 'courses'] as ContentMode[] },
      ]
    : [
        { label: '首頁與活動', ids: ['hero', 'home', 'activities'] as ContentMode[] },
        { label: '公開頁面', ids: ['schedule', 'team', 'about', 'testimonials', 'achievements', 'anniversary', 'media'] as ContentMode[] },
        { label: '全站設定', ids: ['brand'] as ContentMode[] },
      ]).map((group) => ({
    ...group,
    items: modes.filter((item) => group.ids.includes(item.id)),
  })).filter((group) => group.items.length > 0)

  function changeMode(nextMode: ContentMode) {
    if (nextMode === mode) return
    if (!confirmLeaveCourse()) return
    setLocalError('')
    setCourseMessage('')
    setMode(nextMode)
  }

  function confirmLeaveCourse() {
    if (mode !== 'courses' || !selectedCourse || !selectedSeason) return true
    const dirty = JSON.stringify(draft) !== JSON.stringify(courseDraft(selectedCourse, courseOverrides[selectedCourse.slug]))
      || draftCapacity !== (seasonCapacities[selectedSeason.id]?.[selectedCourse.slug] ?? 40)
      || JSON.stringify(draftBilling) !== JSON.stringify(seasonBillingConfigs[selectedSeason.id]?.[selectedCourse.slug] ?? defaultCourseBillingConfig(selectedCourse, selectedSeason.code))
      || (showNewCourse && Boolean(newCourseName.trim()))
    return !dirty || window.confirm(english ? 'This class has unsaved changes. Discard them and go back or switch?' : '有尚未儲存的課程修改，確定放棄並返回／切換嗎？')
  }

  async function deleteSeason(season: CourseSeason) {
    if (seasonActionBusy.current) return
    if (!window.confirm(english ? `Delete ${displayText(season.name)} and its class settings? This cannot be undone. Seasons with registration, attendance, leave or makeup records must be archived instead.` : `確定刪除「${season.name}」及其課程設定？此操作無法復原。有報名、點名、請假或補課等紀錄的季度不能刪除，請改用封存。`)) return
    seasonActionBusy.current = true
    setSeasonActionPending(true)
    try {
      const deleted = await runAction(`delete-season-${season.id}`, { action: 'delete_course_season', seasonId: season.id })
      if (deleted && selectedSeasonId === season.id) {
        setSelectedSeasonId(preferredCourseSeasonId(seasons.filter((item) => item.id !== season.id)))
        setSelectedSlug('')
      }
    } finally {
      seasonActionBusy.current = false
      setSeasonActionPending(false)
    }
  }

  async function addHeroImage(file?: File) {
    if (!file) return
    setIsUploading(true)
    setLocalError('')
    try {
      const url = await uploadSiteImage(file, 'hero')
      setSlides((current) => [...current, url].slice(0, 8))
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : '圖片上傳失敗。')
      throw error
    } finally {
      setIsUploading(false)
    }
  }

  function moveSlide(index: number, direction: -1 | 1) {
    setSlides((current) => {
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return next
    })
  }

  function setClassCoachSelected(coachKey: string, selected: boolean) {
    setDraft((current) => {
      const keys = current.coachKeys ?? []
      return {
        ...current,
        coachKeys: selected
          ? (keys.includes(coachKey) ? keys : [...keys, coachKey])
          : keys.filter((key) => key !== coachKey),
      }
    })
  }

  function moveScheduleCourse(slug: string, direction: -1 | 1) {
    setScheduleOrder((current) => {
      if (!current) return current
      const index = current.findIndex((row) => row.slug === slug)
      const target = index + direction
      if (index < 0 || target < 0 || target >= current.length || current[index].weekday !== current[target].weekday) return current
      const next = [...current]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  async function saveScheduleOrder() {
    if (!selectedSeason || !scheduleOrder || selectedSeason.status === 'archived') return
    const counters = new Map<string, number>()
    const orders = scheduleOrder.map((row) => {
      const displayOrder = counters.get(row.weekday) ?? 0
      counters.set(row.weekday, displayOrder + 1)
      return { courseSlug: row.slug, displayOrder }
    })
    setLocalError('')
    const saved = await runAction(`course-order-${selectedSeason.id}`, {
      action: 'save_course_display_order',
      seasonId: selectedSeason.id,
      orders,
    })
    if (saved) setCourseMessage('課表顯示順序已儲存，前台課表會依這個順序排列。')
  }

  function moveClassCoach(coachKey: string, direction: -1 | 1) {
    setDraft((current) => {
      const keys = [...(current.coachKeys ?? [])]
      const index = keys.indexOf(coachKey)
      const target = index + direction
      if (index < 0 || target < 0 || target >= keys.length) return current
      const next = [...keys]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return { ...current, coachKeys: next }
    })
  }

  async function saveCourse() {
    if (!selectedCourse || !selectedSeason) return
    setLocalError('')
    setCourseMessage('')
    const questionError = questionConfigError(draft.registrationQuestion)
    if (questionError) { setLocalError(questionError); return }
    if (!/^週[一二三四五六日]$/.test(String(draft.weekday ?? '').replace('周', '週'))) {
      setLocalError('請選擇正確的上課星期。')
      return
    }
    if (!/(?:[01]\d|2[0-3]):[0-5]\d/.test(String(draft.classTime ?? ''))) {
      setLocalError('上課時間請包含 24 小時制時間，例如 19:27（1.5-2 小時）。')
      return
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(draft.startTime ?? ''))) {
      setLocalError('請設定教練簽到使用的課程開始時間，例如 19:30。')
      return
    }
    if (!Number.isInteger(draftCapacity) || draftCapacity < 1 || draftCapacity > 500) {
      setLocalError('班級名額請設定為 1 至 500 之間。')
      return
    }
    if (!draft.coachKeys?.length) {
      setLocalError('請至少選擇一位本課程教練。')
      return
    }
    if (selectedSeason.isCurrent && (!draftBilling.scheduleReady || draftBilling.sessionDates.length === 0)) {
      setLocalError('前台招生季度必須先完成實際收費課次設定。')
      return
    }
    const billingError = courseBillingInputError(draftBilling)
    if (billingError) { setLocalError(billingError); return }
    const saved = await runAction(`course-${selectedSeason.id}-${selectedCourse.slug}`, {
      action: 'save_season_course',
      seasonId: selectedSeason.id,
      courseSlug: selectedCourse.slug,
      value: draft,
      capacity: draftCapacity,
      billingConfig: { ...draftBilling, regularCutoffConfigured: true },
    })
    if (!saved) return
    courseSnapshotRef.current = { key: `${selectedSeason.id}:${selectedCourse.slug}`, draft, capacity: draftCapacity, billing: draftBilling }
    setCourseMessage(selectedSeason.isCurrent
      ? '已發布至訓練課程、訓練日程表、課程詳情與報名頁。'
      : english ? `Saved to ${displayText(selectedSeason.name)} as a draft. The public site is unchanged.` : `已儲存至 ${selectedSeason.name}，目前仍是草稿，不會影響前台。`)
  }

  async function createNextSeason() {
    if (!selectedSeason || seasonActionBusy.current) return
    seasonActionBusy.current = true
    setSeasonActionPending(true)
    try {
      await runAction(`create-season-${selectedSeason.id}`, {
        action: 'create_next_course_season',
        sourceSeasonId: selectedSeason.id,
      })
    } finally {
      seasonActionBusy.current = false
      setSeasonActionPending(false)
    }
  }

  async function createSeasonCourse() {
    if (!selectedSeason || !newCourseName.trim() || !newCourseTemplateSlug) {
      setLocalError('請填寫新課程名稱並選擇介紹版型。')
      return
    }
    const created = await runAction(`create-course-${selectedSeason.id}`, {
      action: 'create_season_course',
      seasonId: selectedSeason.id,
      templateSlug: newCourseTemplateSlug,
      name: newCourseName.trim(),
    })
    if (!created) return
    setNewCourseName('')
    setShowNewCourse(false)
  }

  async function duplicateSeasonCourse() {
    if (!selectedSeason || !selectedCourse) return
    await runAction(`duplicate-course-${selectedSeason.id}-${selectedCourse.slug}`, {
      action: 'duplicate_season_course',
      seasonId: selectedSeason.id,
      courseSlug: selectedCourse.slug,
    })
  }

  async function deleteSeasonCourse() {
    if (!selectedSeason || !selectedCourse) return
    if (!window.confirm(english ? `Remove ${displayText(selectedCourse.name)}? Only classes with no registration, attendance, cancellation or makeup records can be deleted.` : `確定移除「${selectedCourse.name}」？只有完全沒有報名、點名、停課或補課資料的課程可以刪除。`)) return
    const deleted = await runAction(`delete-course-${selectedSeason.id}-${selectedCourse.slug}`, {
      action: 'delete_season_course',
      seasonId: selectedSeason.id,
      courseSlug: selectedCourse.slug,
    })
    if (deleted) setSelectedSlug('')
  }

  function rebuildBillingDates() {
    if (!selectedSeason) return
    const generated = defaultCourseBillingConfig({ period: String(draft.period ?? ''), weekday: String(draft.weekday ?? '') }, selectedSeason.code)
    setDraftBilling((current) => ({
      ...current,
      scheduleReady: generated.sessionDates.length > 0,
      sessionDates: generated.sessionDates,
      returningFullPrice: generated.sessionDates.length * current.returningLateRate,
      newFullPrice: generated.sessionDates.length * current.standardLateRate,
    }))
  }

  function applySessionMark(next: { period: string; sessionDates: string[] }) {
    setDraft((current) => ({ ...current, period: next.period }))
    setDraftBilling((current) => ({ ...current, sessionDates: next.sessionDates }))
  }

  function restoreSelectedCourse() {
    if (!selectedCourse) return
    setDraft(courseDraft(selectedCourse, courseOverrides[selectedCourse.slug]))
    setDraftCapacity(selectedSeason ? seasonCapacities[selectedSeason.id]?.[selectedCourse.slug] ?? 40 : 40)
    setDraftBilling(selectedSeason
      ? seasonBillingConfigs[selectedSeason.id]?.[selectedCourse.slug] ?? defaultCourseBillingConfig(selectedCourse, selectedSeason.code)
      : defaultCourseBillingConfig(selectedCourse))
  }

  async function activateSeason(season: CourseSeason) {
    if (!window.confirm(english ? `Publish ${displayText(season.name)} for enrollment? Classes, schedules and registration pages will switch together.` : `確定將 ${season.name} 設為前台招生季度？課程、日程表與報名頁會一起切換。`)) return
    await runAction(`activate-season-${season.id}`, { action: 'activate_course_season', seasonId: season.id })
  }

  async function updateSeasonStatus(season: CourseSeason, status: CourseSeasonStatus) {
    await runAction(`season-status-${season.id}`, { action: 'update_course_season_status', seasonId: season.id, status })
  }

  const panelMediaKeys: Partial<Record<ContentMode, (keyof PageMedia)[]>> = {
    home: ['homeCoursesHero'], schedule: ['coursesHero'], team: ['teamHero'],
    media: ['shopHero', 'shopTitle', 'shopSubtitle', 'anniversaryHero'],
    about: ['aboutPageHero', 'aboutStoryHero'], testimonials: ['testimonialsHero', 'testimonialPathHero'],
  }
  const mediaForCurrentPanel = () => mergeAdminFields(content.pageMedia, pageMedia, panelMediaKeys[mode] ?? [])
  const restorePageMedia = () => setPageMedia((current) => mergeAdminFields(current, content.pageMedia, panelMediaKeys[mode] ?? []))

  const saveButton = (id: string, section: string, value: unknown, label = '儲存並發布') => (
    <button type="button" onClick={() => runAction(id, { action: 'save_site_content', section, value })} className="apple-button-primary gap-2 px-6 py-3">
      <Save className="h-4 w-4" />{label}
    </button>
  )

  const multiSaveButton = (id: string, entries: Array<{ section: string; value: unknown }>, label = '儲存並發布') => (
    <button type="button" onClick={() => runAction(id, { action: 'save_site_contents', entries })} className="apple-button-primary gap-2 px-6 py-3">
      <Save className="h-4 w-4" />{label}
    </button>
  )

  const restoreButton = (onRestore: () => void) => (
    <button type="button" onClick={() => { onRestore(); setLocalError(''); setCourseMessage('') }} className="apple-button-outline gap-2 px-5 py-3">
      <Undo2 className="h-4 w-4" />還原未儲存變更
    </button>
  )

  const actionBar = (onRestore: () => void, save: React.ReactNode) => (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
      {restoreButton(onRestore)}
      {save}
    </div>
  )

  async function saveCoachProfile(profile: CoachPublicProfile) {
    await runAction(`save-coach-profile-${profile.coachKey}`, {
      action: 'save_coach_public_profile',
      coachKey: profile.coachKey,
      value: profile,
    })
  }

  const panelHeader = (title: string, description: string, previewPath?: string) => (
    <div className="flex flex-col justify-between gap-4 border-b border-black/10 px-5 py-5 sm:px-6 md:flex-row md:items-center">
      <div>
        <h2 className="text-xl font-black text-apple-gray-900">{title}</h2>
        {description ? <p className="mt-1 text-sm leading-6 text-apple-gray-600">{description}</p> : null}
      </div>
      {previewPath ? <a href={previewPath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-apple-blue">查看前台<ExternalLink className="h-4 w-4" /></a> : null}
    </div>
  )

  return (
    <AdminContentManagerView
      content={content}
      courses={courses}
      seasons={seasons}
      scope={scope}
      onBack={onBack}
      english={english}
      displayText={displayText}
      mode={mode}
      slides={slides}
      setSlides={setSlides}
      activities={activities}
      setActivities={setActivities}
      brand={brand}
      setBrand={setBrand}
      home={home}
      setHome={setHome}
      about={about}
      setAbout={setAbout}
      coursesPage={coursesPage}
      setCoursesPage={setCoursesPage}
      testimonials={testimonials}
      setTestimonials={setTestimonials}
      team={team}
      setTeam={setTeam}
      achievements={achievements}
      setAchievements={setAchievements}
      anniversary={anniversary}
      setAnniversary={setAnniversary}
      coachDrafts={coachDrafts}
      setCoachDrafts={setCoachDrafts}
      draggedCoach={draggedCoach}
      setDraggedCoach={setDraggedCoach}
      orderedCoachKeys={orderedCoachKeys}
      moveCoach={moveCoach}
      pageMedia={pageMedia}
      setPageMedia={setPageMedia}
      selectedSeasonId={selectedSeasonId}
      setSelectedSeasonId={setSelectedSeasonId}
      selectedSlug={selectedSlug}
      setSelectedSlug={setSelectedSlug}
      draft={draft}
      setDraft={setDraft}
      draftCapacity={draftCapacity}
      setDraftCapacity={setDraftCapacity}
      draftBilling={draftBilling}
      setDraftBilling={setDraftBilling}
      classTimeChoices={classTimeChoices}
      meetingPointChoices={meetingPointChoices}
      isUploading={isUploading}
      localError={localError}
      setLocalError={setLocalError}
      courseMessage={courseMessage}
      setCourseMessage={setCourseMessage}
      showNewCourse={showNewCourse}
      setShowNewCourse={setShowNewCourse}
      scheduleOrder={scheduleOrder}
      setScheduleOrder={setScheduleOrder}
      newCourseName={newCourseName}
      setNewCourseName={setNewCourseName}
      seasonActionPending={seasonActionPending}
      newCourseTemplateSlug={newCourseTemplateSlug}
      setNewCourseTemplateSlug={setNewCourseTemplateSlug}
      selectedSeason={selectedSeason}
      seasonCourses={seasonCourses}
      selectedCourse={selectedCourse}
      contentDirty={contentDirty}
      changeMode={changeMode}
      confirmLeaveCourse={confirmLeaveCourse}
      deleteSeason={deleteSeason}
      addHeroImage={addHeroImage}
      moveSlide={moveSlide}
      setClassCoachSelected={setClassCoachSelected}
      moveScheduleCourse={moveScheduleCourse}
      saveScheduleOrder={saveScheduleOrder}
      moveClassCoach={moveClassCoach}
      saveCourse={saveCourse}
      createNextSeason={createNextSeason}
      createSeasonCourse={createSeasonCourse}
      duplicateSeasonCourse={duplicateSeasonCourse}
      deleteSeasonCourse={deleteSeasonCourse}
      rebuildBillingDates={rebuildBillingDates}
      applySessionMark={applySessionMark}
      restoreSelectedCourse={restoreSelectedCourse}
      activateSeason={activateSeason}
      updateSeasonStatus={updateSeasonStatus}
      mediaForCurrentPanel={mediaForCurrentPanel}
      restorePageMedia={restorePageMedia}
      saveButton={saveButton}
      multiSaveButton={multiSaveButton}
      actionBar={actionBar}
      saveCoachProfile={saveCoachProfile}
      panelHeader={panelHeader}
      groupedModes={groupedModes}
      activeMode={activeMode}
    />
  )
}
