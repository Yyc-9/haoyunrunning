'use client'

import { courseBillingInputError } from '@/lib/admin-course-validation'
import { useLanguage } from '@/app/language-context'
import { toEnglishWebsiteText } from '@/lib/english-website'

import Image from 'next/image'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Award,
  BadgeInfo,
  CalendarRange,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Film,
  GalleryHorizontalEnd,
  GripVertical,
  Home,
  ImageIcon,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Megaphone,
  Plus,
  Save,
  ShoppingBag,
  Sparkles,
  Trash2,
  Undo2,
  UsersRound,
} from 'lucide-react'
import { useAdminUnsavedChanges } from '@/lib/admin-unsaved-changes'
import { reconcileAdminDraft, mergeAdminFields } from '@/lib/admin-draft'
import { APP_TIME_ZONE_LABEL } from '@/lib/app-time'
import { supabase } from '@/lib/supabase'
import CourseRegistrationQuestionEditor from './CourseRegistrationQuestionEditor'
import { CourseScheduleBadgeFields } from './CourseScheduleBadgeFields'
import { questionConfigError } from '@/lib/course-registration-question'
import { courseSeasonCampaignLabel, courseSeasonStatusLabels, preferredCourseSeasonId, type CourseSeason, type CourseSeasonStatus } from '@/lib/course-seasons'
import { isLegacyCourseTargetAudience } from '@/lib/managed-courses'
import { compareCourses, normalizeWeekday, orderedWeekdays } from '@/lib/course-sort'
import { collectStoredCourseText, storedClassTimes, storedMeetingPoints } from '@/lib/course-data-choices'
import { CourseDataChoiceFields, CoursePeriodDateFields, CourseSessionDayPicker } from '@/components/admin/CourseDataEntry'
import { defaultCourseBillingConfig, type CourseBillingConfig } from '@/lib/course-pricing'
import { publicPricingSummary } from '@/lib/public-course-presentation'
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
import { getYouTubeEmbedUrl } from '@/lib/youtube'
import CroppableImageInput from '@/components/admin/CroppableImageInput'
import CourseCoachAvatar from '@/components/CourseCoachAvatar'
import { reconcileCourseField } from '@/lib/admin-course-edit-state'

type CourseSummary = {
  slug: string
  name: string
  weekday: string
  location: string
  period: string
  classTime: string
  meetingPoint: string
  feeNote: string
  campaignLabel: string
  slogan: string
  targetAudience: string
  focus: string
  benefits: string[]
  trainingItems: string[]
  suitableFor: string[]
  enrollmentNote: string
  signupUrl: string
  coachKeys: string[]
}

type AdminContentManagerProps = {
  content: SiteContent
  courses: CourseSummary[]
  seasons: CourseSeason[]
  scope?: 'content' | 'seasons'
  onBack?: () => void
  runAction: (id: string, action: Record<string, unknown>) => Promise<boolean>
}

type ContentMode = 'overview' | 'hero' | 'home' | 'activities' | 'schedule' | 'team' | 'seasons' | 'brand' | 'media' | 'about' | 'testimonials' | 'achievements' | 'anniversary' | 'courses'

async function uploadSiteImage(file: File, folder: 'hero' | 'brand' | 'pages' | 'coaches') {
  if (!supabase) throw new Error('圖片服務尚未設定。')
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('請重新登入管理員帳號。')
  const formData = new FormData()
  formData.set('file', file)
  formData.set('folder', folder)
  const response = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}` },
    body: formData,
  })
  const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string }
  if (!response.ok || !payload.url) throw new Error(payload.error || '圖片上傳失敗。')
  return payload.url
}

async function uploadSiteVideo(file: File) {
  if (!supabase) throw new Error('影片服務尚未設定。')
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('請重新登入管理員帳號。')

  const signResponse = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contentType: file.type,
      fileSize: file.size,
      folder: 'pages',
    }),
  })
  const signed = (await signResponse.json().catch(() => ({}))) as {
    url?: string
    path?: string
    token?: string
    error?: string
  }
  if (!signResponse.ok || !signed.url || !signed.path || !signed.token) {
    throw new Error(signed.error || '無法建立影片上傳憑證。')
  }

  const { error } = await supabase.storage
    .from('site-media')
    .uploadToSignedUrl(signed.path, signed.token, file, {
      contentType: file.type,
      cacheControl: '31536000',
    })
  if (error) throw new Error(error.message || '影片上傳失敗。')
  return signed.url
}

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? 'md:col-span-2' : ''}><span className="mb-2 block text-xs font-bold text-apple-gray-500">{label}</span>{children}</label>
}

function ImageField({
  label,
  value,
  folder,
  objectPosition,
  aspectRatio = 16 / 9,
  aspectLabel = '16:9',
  outputWidth = 2000,
  preview,
  previewShape = 'rectangle',
  description,
  buttonLabel = '更換圖片',
  onChange,
  onError,
}: {
  label: string
  value: string
  folder: 'brand' | 'pages' | 'coaches'
  objectPosition?: string
  aspectRatio?: number
  aspectLabel?: string
  outputWidth?: number
  preview?: React.ReactNode
  previewShape?: 'rectangle' | 'circle'
  description?: string
  buttonLabel?: string
  onChange: (url: string) => void
  onError: (message: string) => void
}) {
  const { language } = useLanguage()
  const [uploading, setUploading] = useState(false)
  async function upload(file?: File) {
    if (!file) return
    setUploading(true)
    onError('')
    try {
      onChange(await uploadSiteImage(file, folder))
    } catch (error) {
      onError(error instanceof Error ? error.message : '圖片上傳失敗。')
      throw error
    } finally {
      setUploading(false)
    }
  }
  return (
    <div className="admin-image-slot border-b border-black/10 py-5 first:pt-0 last:border-0 last:pb-0">
      <p className="text-xs font-black tracking-wide text-apple-gray-500">出現位置</p>
      <p className="mt-1 font-black text-apple-gray-900">{label}</p>
      {description ? <p className="mt-1 max-w-xl text-sm leading-6 text-apple-gray-600">{description}</p> : null}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="shrink-0">
          <p className="mb-2 text-xs font-bold text-apple-gray-500">目前預覽</p>
          {preview ? <div className="flex flex-col items-center gap-2 sm:w-44">{preview}<span className="text-xs text-apple-gray-500">課程顯示預覽</span></div> : <div className="relative h-28 w-44 max-w-full overflow-hidden rounded-lg bg-apple-gray-100">
            {value ? <Image src={value} alt={language === 'en' ? `${toEnglishWebsiteText(label)} preview` : `${label}預覽`} fill sizes="176px" className="object-cover" style={objectPosition ? { objectPosition } : undefined} /> : <ImageIcon className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-apple-gray-400" />}
          </div>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-apple-gray-500">規格</p>
          <p className="mt-1 text-sm text-apple-gray-700">{aspectLabel}，輸出寬度 {outputWidth} 像素</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-apple-gray-600">這裡只更新草稿。按這一區的「儲存並發布」之後，前台才會換成新圖。</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <CroppableImageInput
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-black/10 bg-white px-4 py-2 text-sm font-bold hover:bg-apple-gray-100"
              disabled={uploading}
              aspectRatio={aspectRatio}
              aspectLabel={aspectLabel}
              outputWidth={outputWidth}
              previewShape={previewShape}
              minOutputWidth={previewShape === 'circle' ? 600 : 0}
              cropHint={previewShape === 'circle' ? '將臉部置於圓框中央，保留頭頂與下巴，避免裁入手臂。' : undefined}
              onCroppedFile={upload}
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              {buttonLabel}
            </CroppableImageInput>
            {value ? <button type="button" className="inline-flex min-h-11 items-center rounded-lg border border-black/10 px-4 text-sm font-bold text-apple-gray-700 hover:bg-apple-gray-100" onClick={() => onChange('')}>移除圖片</button> : null}
          </div>
        </div>
      </div>
    </div>
  )
}

function VideoField({ label, value, onChange, onError }: { label: string; value: string; onChange: (url: string) => void; onError: (message: string) => void }) {
  const { language } = useLanguage()
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const youtubeEmbedUrl = getYouTubeEmbedUrl(value)

  async function upload(file?: File) {
    if (!file) return
    setUploading(true)
    setUploadError('')
    onError('')
    try {
      onChange(await uploadSiteVideo(file))
    } catch (error) {
      const message = error instanceof Error ? error.message : '影片上傳失敗。'
      setUploadError(message)
      onError(message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="md:col-span-2 rounded-lg border border-black/10 bg-apple-gray-50 p-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,280px)_1fr] sm:items-center">
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-md bg-black">
          {youtubeEmbedUrl ? (
            <iframe
              src={youtubeEmbedUrl}
              title={language === 'en' ? `${toEnglishWebsiteText(label)} preview` : `${label}預覽`}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="h-full w-full"
            />
          ) : value ? (
            <video src={value} controls muted playsInline preload="none" className="h-full w-full object-contain" />
          ) : (
            <Film className="h-9 w-9 text-white/50" />
          )}
        </div>
        <div className="min-w-0">
          <p className="font-black text-apple-gray-900">{label}</p>
          <p className="mt-1 break-all text-xs leading-5 text-apple-gray-500">{value || '尚未設定影片；沒有影片時，前台不會保留空白區塊。'}</p>
          <input
            type="url"
            value={value}
            onChange={(event) => { setUploadError(''); onError(''); onChange(event.target.value) }}
            placeholder="貼上 YouTube 網址，或使用下方按鈕上傳影片"
            className="apple-input mt-3"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-black/10 bg-white px-4 text-sm font-bold hover:bg-apple-gray-100">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
              {value ? '更換影片' : '上傳影片'}
              <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" disabled={uploading} onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void upload(file)
              }} />
            </label>
            {value ? (
              <button type="button" onClick={() => { setUploadError(''); onError(''); onChange('') }} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold text-red-600 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
                移除影片
              </button>
            ) : null}
          </div>
          {uploadError ? <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold leading-6 text-red-700">{uploadError}</p> : null}
          <p className="mt-2 text-xs text-apple-gray-400">支援 YouTube、MP4、WebM、MOV；上傳影片最大 50 MB。</p>
        </div>
      </div>
    </div>
  )
}

function courseDraft(course: CourseSummary, override?: CourseOverride): CourseOverride {
  return {
    active: override?.active !== false,
    templateSlug: override?.templateSlug || course.slug,
    name: override?.name || course.name,
    timetableName: override?.timetableName ?? '',
    includeSeasonInName: override?.includeSeasonInName !== false,
    weekday: override?.weekday || course.weekday,
    location: override?.location || course.location,
    period: override?.period || course.period,
    classTime: override?.classTime || course.classTime,
    startTime: override?.startTime || '',
    timeZone: 'Asia/Taipei',
    meetingPoint: override?.meetingPoint || course.meetingPoint,
    feeNote: override?.feeNote || course.feeNote,
    campaignLabel: override?.campaignLabel || course.campaignLabel,
    customCampaignLabel: override?.customCampaignLabel,
    slogan: override?.slogan || course.slogan,
    targetAudience: override?.targetAudience && !isLegacyCourseTargetAudience(override.targetAudience)
      ? override.targetAudience
      : course.targetAudience,
    focus: override?.focus || course.focus,
    benefits: override?.benefits?.length ? override.benefits : course.benefits,
    trainingItems: override?.trainingItems ?? course.trainingItems,
    suitableFor: override?.suitableFor?.length ? override.suitableFor : course.suitableFor,
    enrollmentNote: override?.enrollmentNote ?? course.enrollmentNote,
    registrationQuestion: override?.registrationQuestion,
    signupUrl: override?.signupUrl || course.signupUrl,
    coachKeys: override?.coachKeys?.length ? override.coachKeys : course.coachKeys,
    scheduleBadge: override?.scheduleBadge,
  }
}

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
      <div><h2 className="text-xl font-black text-apple-gray-900">{title}</h2><p className="mt-1 text-sm leading-6 text-apple-gray-600">{description}</p></div>
      {previewPath ? <a href={previewPath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-apple-blue">查看前台<ExternalLink className="h-4 w-4" /></a> : null}
    </div>
  )

  return (
    <section className="grid min-w-0 max-w-full gap-5">
      <div className="admin-content-switcher rounded-lg border border-black/10 bg-white p-4">
        <p className="text-sm leading-6 text-apple-gray-600">先選要改的頁面。圖片選好之後，還要按該區的「儲存並發布」，前台才會換上。</p>
        <div className="mt-3 space-y-3">
          {groupedModes.map((group) => (
            <div key={group.label}>
              <p className="mb-2 text-xs font-black tracking-wide text-apple-gray-500">{group.label}</p>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label={group.label}>
                {group.items.filter((item) => item.id !== 'overview').map((item) => {
                  const Icon = item.icon
                  return <button key={item.id} type="button" role="tab" aria-selected={mode === item.id} aria-controls="admin-content-panel" onClick={() => changeMode(item.id)} className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold ring-1 ring-inset ${mode === item.id ? 'bg-black text-white ring-black' : 'bg-white text-apple-gray-700 ring-black/10 hover:bg-apple-gray-100'}`}><Icon className="h-4 w-4 shrink-0" />{item.label}</button>
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div id="admin-content-panel" className="min-w-0">
        {scope === 'seasons' ? <button type="button" className="apple-button-outline mb-4 gap-2 px-4 py-2.5" onClick={() => {
          if (mode === 'courses') changeMode('seasons')
          else onBack?.()
        }}><Undo2 className="h-4 w-4" />{mode === 'courses' ? '返回季度列表' : '返回學員與統計'}</button> : null}
        <p className="sr-only" aria-live="polite">目前顯示：{activeMode?.label}</p>
        {contentDirty && scope === 'content' ? <p className="mb-4 text-sm font-semibold text-amber-800">有尚未儲存的內容；切換內容區塊會保留草稿，離開工作區前請先儲存。</p> : null}
        {localError ? <p className="mb-5 rounded-lg bg-red-50 px-5 py-4 text-sm font-semibold text-red-600">{localError}</p> : null}

        {mode === 'hero' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('首頁輪播圖片', '最多 8 張，可調整順序或刪除。建議使用橫式高解析度照片。', '/')}
            <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
              {slides.map((slide, index) => <article key={`${slide}-${index}`} className="overflow-hidden rounded-lg border border-black/10"><div className="relative aspect-video bg-apple-gray-100"><Image src={slide} alt={english ? `Homepage slide ${index + 1}` : `首頁輪播 ${index + 1}`} fill sizes="360px" className="object-cover" /></div><div className="flex items-center justify-between p-3"><span className="text-xs font-bold text-apple-gray-500">{english ? `Image ${index + 1}` : `第 ${index + 1} 張`}</span><div className="flex gap-1"><button title="向前移動" type="button" disabled={index === 0} onClick={() => moveSlide(index, -1)} className="p-2 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button><button title="向後移動" type="button" disabled={index === slides.length - 1} onClick={() => moveSlide(index, 1)} className="p-2 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button><button title="刪除圖片" type="button" disabled={slides.length <= 1} onClick={() => setSlides((current) => current.filter((_, i) => i !== index))} className="p-2 text-red-500 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button></div></div></article>)}
              <CroppableImageInput
                className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-black/20 bg-apple-gray-50 text-sm font-bold text-apple-gray-600"
                disabled={isUploading || slides.length >= 8}
                aspectRatio={16 / 9}
                aspectLabel="16:9"
                outputWidth={2000}
                onCroppedFile={addHeroImage}
              >
                <ImagePlus className="mb-3 h-6 w-6" />
                {isUploading ? '圖片上傳中...' : '新增輪播圖片'}
              </CroppableImageInput>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => setSlides(content.heroSlides), saveButton('save-hero', 'hero_slides', slides, '儲存輪播'))}</div>
          </div>
        ) : null}

        {mode === 'home' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('首頁文案', '管理近期報名與課程預覽的標題及說明；首頁順序固定為近期報名、課程預覽。', '/')}
            <div className="p-5">
              <ImageField label="首頁課程預覽背景圖" value={pageMedia.homeCoursesHero} folder="pages" onChange={(homeCoursesHero) => setPageMedia((current) => ({ ...current, homeCoursesHero }))} onError={setLocalError} />
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {([['activitiesLabel','近期報名小標'],['activitiesTitle','近期報名標題'],['activitiesDescription','近期報名說明'],['coursesLabel','課程預覽小標'],['coursesTitle','課程預覽標題'],['coursesDescription','課程預覽說明'],['coursesCtaLabel','課程預覽按鈕']] as const).map(([key,label]) => <Field key={key} label={label} wide={key.endsWith('Description')}><input value={home[key]} onChange={(e)=>setHome((c)=>({...c,[key]:e.target.value}))} className="apple-input" /></Field>)}
              </div>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => { setHome(content.home); restorePageMedia() }, multiSaveButton('save-home', [{ section: 'home_content', value: home }, { section: 'page_media', value: mediaForCurrentPanel() }]))}</div>
          </div>
        ) : null}

        {mode === 'schedule' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('訓練日程頁', '管理完整課程頁的首屏與加入課程四步驟；班級資料仍由季度管理維護。', '/courses')}
            <div className="p-5">
              <ImageField label="訓練日程首屏背景圖" value={pageMedia.coursesHero} folder="pages" onChange={(coursesHero) => setPageMedia((current) => ({ ...current, coursesHero }))} onError={setLocalError} />
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <Field label="首屏小標"><input value={coursesPage.heroLabel} onChange={(event) => setCoursesPage((current) => ({ ...current, heroLabel: event.target.value }))} className="apple-input" /></Field>
                <Field label="首屏標題"><input value={coursesPage.heroTitle} onChange={(event) => setCoursesPage((current) => ({ ...current, heroTitle: event.target.value }))} className="apple-input" /></Field>
                <Field label="首屏說明" wide><textarea rows={4} value={coursesPage.heroDescription} onChange={(event) => setCoursesPage((current) => ({ ...current, heroDescription: event.target.value }))} className="apple-input resize-y" /></Field>
                <Field label="加入流程小標"><input value={coursesPage.guideLabel} onChange={(event) => setCoursesPage((current) => ({ ...current, guideLabel: event.target.value }))} className="apple-input" /></Field>
                <Field label="加入流程標題"><input value={coursesPage.guideTitle} onChange={(event) => setCoursesPage((current) => ({ ...current, guideTitle: event.target.value }))} className="apple-input" /></Field>
                <div className="md:col-span-2">
                  <h3 className="mb-3 font-black">四個加入步驟</h3>
                  {coursesPage.guideSteps.map((step, index) => (
                    <div key={index} className="grid gap-3 border-t border-black/10 py-4 md:grid-cols-2">
                      <input value={step.title} onChange={(event) => setCoursesPage((current) => ({ ...current, guideSteps: current.guideSteps.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item) }))} className="apple-input" />
                      <textarea rows={2} value={step.description} onChange={(event) => setCoursesPage((current) => ({ ...current, guideSteps: current.guideSteps.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item) }))} className="apple-input resize-y" />
                    </div>
                  ))}
                </div>
                <div className="md:col-span-2 border-t border-black/10 pt-6">
                  <Field label="常見問題標題" wide>
                    <input value={coursesPage.faqTitle} onChange={(event) => setCoursesPage((current) => ({ ...current, faqTitle: event.target.value }))} className="apple-input" />
                  </Field>
                  <h3 className="mb-3 mt-6 font-black">常見問題內容</h3>
                  {coursesPage.faqs.map((item, index) => (
                    <div key={index} className="grid gap-3 border-t border-black/10 py-4 md:grid-cols-2">
                      <input value={item.title} onChange={(event) => setCoursesPage((current) => ({ ...current, faqs: current.faqs.map((entry, itemIndex) => itemIndex === index ? { ...entry, title: event.target.value } : entry) }))} className="apple-input" placeholder="問題" />
                      <textarea rows={3} value={item.description} onChange={(event) => setCoursesPage((current) => ({ ...current, faqs: current.faqs.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry) }))} className="apple-input resize-y" placeholder="回答" />
                    </div>
                  ))}
                </div>
                <div className="md:col-span-2 border-t border-black/10 pt-6">
                  <h3 className="mb-3 font-black">課表下方三項重點</h3>
                  {coursesPage.highlights.map((item, index) => (
                    <div key={index} className="grid gap-3 border-t border-black/10 py-4 md:grid-cols-2">
                      <input value={item.title} onChange={(event) => setCoursesPage((current) => ({ ...current, highlights: current.highlights.map((entry, itemIndex) => itemIndex === index ? { ...entry, title: event.target.value } : entry) }))} className="apple-input" placeholder="重點標題" />
                      <textarea rows={2} value={item.description} onChange={(event) => setCoursesPage((current) => ({ ...current, highlights: current.highlights.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry) }))} className="apple-input resize-y" placeholder="重點說明" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => { setCoursesPage(content.coursesPage); restorePageMedia() }, multiSaveButton('save-schedule', [{ section: 'courses_page_content', value: coursesPage }, { section: 'page_media', value: mediaForCurrentPanel() }]))}</div>
          </div>
        ) : null}

        {mode === 'activities' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">{panelHeader('首頁活動入口', '新增活動、報名頁或外部連結，首頁會依順序顯示。', '/')}
            <div className="divide-y divide-black/10">{activities.map((activity,index)=><div key={index} className="grid gap-3 p-5 md:grid-cols-2"><Field label="活動名稱"><input value={activity.title} onChange={(e)=>setActivities((c)=>c.map((x,i)=>i===index?{...x,title:e.target.value}:x))} className="apple-input" /></Field><Field label="按鈕文字（選填）"><input value={activity.action} onChange={(e)=>setActivities((c)=>c.map((x,i)=>i===index?{...x,action:e.target.value}:x))} className="apple-input" /></Field><Field label="活動說明" wide><textarea rows={3} value={activity.description} onChange={(e)=>setActivities((c)=>c.map((x,i)=>i===index?{...x,description:e.target.value}:x))} className="apple-input resize-y" /></Field><Field label="連結（選填，留空即為公告）"><input value={activity.href} onChange={(e)=>setActivities((c)=>c.map((x,i)=>i===index?{...x,href:e.target.value}:x))} className="apple-input" /></Field><button title="刪除活動" type="button" onClick={()=>setActivities((c)=>c.filter((_,i)=>i!==index))} className="self-end justify-self-start rounded-lg px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50"><Trash2 className="mr-2 inline h-4 w-4" />刪除</button></div>)}</div>
            <div className="flex flex-col justify-between gap-3 border-t border-black/10 p-5 lg:flex-row">
              <button type="button" disabled={activities.length>=8} onClick={()=>setActivities((c)=>[...c,{title:'',description:'',action:'',href:''}])} className="apple-button-outline gap-2 px-5 py-3"><Plus className="h-4 w-4" />新增活動</button>
              {actionBar(() => setActivities(content.activities), saveButton('save-activities','home_activities',activities,'發布活動入口'))}
            </div>
          </div>
        ) : null}

        {mode === 'team' ? (
          <div className="space-y-5">
            <a href="#admin-coach-photos" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-apple-blue underline underline-offset-4">編輯課程教練頭像與裁切<ArrowDown aria-hidden="true" className="h-4 w-4" /></a>
            <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
              {panelHeader('團隊陣容頁面介紹', '管理首屏介紹與教練名單上方標題。', '/team')}
              <div className="p-5">
                <ImageField label="教練團隊首屏背景圖" value={pageMedia.teamHero} folder="pages" onChange={(teamHero) => setPageMedia((current) => ({ ...current, teamHero }))} onError={setLocalError} />
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <Field label="首屏小標"><input value={team.eyebrow} onChange={(event) => setTeam((current) => ({ ...current, eyebrow: event.target.value }))} className="apple-input" /></Field>
                  <Field label="首屏標題"><input value={team.title} onChange={(event) => setTeam((current) => ({ ...current, title: event.target.value }))} className="apple-input" /></Field>
                  <Field label="首屏說明" wide><textarea rows={4} value={team.description} onChange={(event) => setTeam((current) => ({ ...current, description: event.target.value }))} className="apple-input resize-y" /></Field>
                  <Field label="名單小標"><input value={team.rosterLabel} onChange={(event) => setTeam((current) => ({ ...current, rosterLabel: event.target.value }))} className="apple-input" /></Field>
                  <Field label="名單標題"><input value={team.rosterTitle} onChange={(event) => setTeam((current) => ({ ...current, rosterTitle: event.target.value }))} className="apple-input" /></Field>
                </div>
              </div>
              <div className="border-t border-black/10 p-5">{actionBar(() => { setTeam(content.team); restorePageMedia() }, multiSaveButton('save-team', [{ section: 'team_content', value: team }, { section: 'page_media', value: mediaForCurrentPanel() }]))}</div>
            </div>

            <div id="admin-coach-photos" className="scroll-mt-28 overflow-hidden rounded-lg border border-black/10 bg-white">
              {panelHeader('教練照片與公開資料', '課程頭像與團隊照片分開維護。更換後請按「儲存並發布教練資料」，同一位教練的所有課程會同步更新；課程歸屬仍在季度管理設定。', '/team')}
              <div className="border-b border-black/10 p-5">
                <p className="mb-4 text-sm leading-6 text-apple-gray-600">拖動把手或使用上下箭頭調整順序，然後儲存排序。只影響團隊陣容，不改變課程歸屬。</p>
                {actionBar(() => setTeam((current) => ({ ...current, coachOrder: content.team.coachOrder ?? [] })), saveButton('save-coach-order', 'team_content', team, '儲存教練排序'))}
              </div>
              <div className="divide-y divide-black/10">
                {orderedCoachKeys.map((key) => coachDrafts[key])
                  .map((profile, index) => (
                    <details key={profile.coachKey} className="group" onDragOver={(event) => { event.preventDefault() }} onDrop={(event) => { event.preventDefault(); if (draggedCoach) moveCoach(draggedCoach, profile.coachKey); setDraggedCoach(null) }}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 hover:bg-apple-gray-50">
                        <span className="flex shrink-0 items-center" onClick={(event) => event.preventDefault()}>
                          <button type="button" draggable aria-label={english ? `Drag to reorder ${displayText(profile.displayName)}` : `拖動${profile.displayName}排序`} onDragStart={(event) => { setDraggedCoach(profile.coachKey); event.dataTransfer.setData('text/plain', profile.coachKey); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDraggedCoach(null)} className="flex h-11 w-8 cursor-grab items-center justify-center"><GripVertical className="h-5 w-5" /></button>
                          <button type="button" disabled={index === 0} aria-label={english ? `Move ${displayText(profile.displayName)} up` : `上移${profile.displayName}`} onClick={() => moveCoach(profile.coachKey, orderedCoachKeys[index - 1])} className="flex h-11 w-11 items-center justify-center disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                          <button type="button" disabled={index === orderedCoachKeys.length - 1} aria-label={english ? `Move ${displayText(profile.displayName)} down` : `下移${profile.displayName}`} onClick={() => moveCoach(profile.coachKey, orderedCoachKeys[index + 1])} className="flex h-11 w-11 items-center justify-center disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                        </span>
                        <div className="min-w-0 flex-1 text-left">
                          <p className="truncate font-black text-apple-gray-900">{profile.displayName}</p>
                          <p className="mt-1 truncate text-xs text-apple-gray-500">{profile.published ? '前台顯示中' : '前台隱藏'} · {profile.role || '尚未填寫職務'}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-apple-gray-100 px-3 py-1.5 text-xs font-black text-apple-gray-600 group-open:bg-black group-open:text-white">編輯</span>
                      </summary>
                      <div className="border-t border-black/10 bg-apple-gray-50 p-5">
                        <ImageField
                          label="課程詳情頭像（1:1，臉部近景）"
                          value={profile.avatarUrl}
                          folder="coaches"
                          aspectRatio={1}
                          aspectLabel="1:1"
                          outputWidth={1200}
                          previewShape="circle"
                          buttonLabel="上傳高清頭像並裁切"
                          description="建議使用 1200 × 1200 px 以上的清晰原圖。支援 JPG、PNG、WebP；可調整縮放與位置，裁切後不再二次放大。"
                          preview={<CourseCoachAvatar src={profile.avatarUrl} name={profile.displayName} focusX={profile.avatarFocusX} focusY={profile.avatarFocusY} />}
                          objectPosition={`${profile.avatarFocusX}% ${profile.avatarFocusY}%`}
                          onChange={(avatarUrl) => setCoachDrafts((current) => ({
                            ...current,
                            [profile.coachKey]: { ...current[profile.coachKey], avatarUrl, avatarFocusX: 50, avatarFocusY: 50 },
                          }))}
                          onError={setLocalError}
                        />
                        <ImageField
                          label="團隊頁照片（3:2，上半身／人物照）"
                          value={profile.fullBodyImageUrl}
                          folder="coaches"
                          aspectRatio={3 / 2}
                          aspectLabel="3:2"
                          outputWidth={1600}
                          objectPosition={`${profile.fullBodyFocusX}% ${profile.fullBodyFocusY}%`}
                          onChange={(fullBodyImageUrl) => setCoachDrafts((current) => ({
                            ...current,
                            [profile.coachKey]: { ...current[profile.coachKey], fullBodyImageUrl },
                          }))}
                          onError={setLocalError}
                        />
                        <div className="mt-5 grid gap-4 md:grid-cols-2">
                          <Field label="公開姓名"><input value={profile.displayName} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], displayName: event.target.value } }))} className="apple-input" /></Field>
                          <Field label="暱稱"><input value={profile.nickname} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], nickname: event.target.value } }))} className="apple-input" /></Field>
                          <Field label="職務與專長" wide><input value={profile.role} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], role: event.target.value } }))} className="apple-input" /></Field>
                          <Field label="公開介紹" wide><textarea rows={5} value={profile.bio} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], bio: event.target.value } }))} className="apple-input resize-y" /></Field>
                          <Field label="教學專長（每行一項）"><textarea rows={5} value={profile.specialties.join('\n')} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], specialties: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean) } }))} className="apple-input resize-y" /></Field>
                          <Field label="帶訓風格"><textarea rows={5} value={profile.style} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], style: event.target.value } }))} className="apple-input resize-y" /></Field>
                          <Field label="代表經歷（每行一項）"><textarea rows={6} value={profile.achievements.join('\n')} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], achievements: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean) } }))} className="apple-input resize-y" /></Field>
                          <Field label="教練證照（每行一項）"><textarea rows={6} value={profile.certifications.join('\n')} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], certifications: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean) } }))} className="apple-input resize-y" /></Field>
                          <Field label={english ? `Photo horizontal focus ${profile.fullBodyFocusX}%` : `照片水平焦點 ${profile.fullBodyFocusX}%`}>
                            <input type="range" min={0} max={100} value={profile.fullBodyFocusX} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], fullBodyFocusX: Number(event.target.value) } }))} className="w-full accent-black" />
                          </Field>
                          <Field label={english ? `Photo vertical focus ${profile.fullBodyFocusY}%` : `照片垂直焦點 ${profile.fullBodyFocusY}%`}>
                            <input type="range" min={0} max={100} value={profile.fullBodyFocusY} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], fullBodyFocusY: Number(event.target.value) } }))} className="w-full accent-black" />
                          </Field>
                          <label className="flex items-center gap-3 text-sm font-bold md:col-span-2">
                            <input type="checkbox" checked={profile.published} onChange={(event) => setCoachDrafts((current) => ({ ...current, [profile.coachKey]: { ...current[profile.coachKey], published: event.target.checked } }))} className="h-4 w-4" />
                            在團隊陣容與課程教練選單顯示
                          </label>
                        </div>
                        <div className="mt-5 border-t border-black/10 pt-5">
                          {actionBar(
                            () => setCoachDrafts((current) => ({
                              ...current,
                              [profile.coachKey]: content.coachProfiles[profile.coachKey] ?? current[profile.coachKey],
                            })),
                            <button type="button" onClick={() => void saveCoachProfile(profile)} className="apple-button-primary gap-2 px-6 py-3">
                              <Save className="h-4 w-4" />儲存並發布教練資料
                            </button>
                          )}
                        </div>
                      </div>
                    </details>
                  ))}
              </div>
            </div>
          </div>
        ) : null}

        {mode === 'brand' ? <div className="overflow-hidden rounded-lg border border-black/10 bg-white">{panelHeader('品牌與聯絡','頁尾 Logo、品牌文字與聯絡資料會同步到前台；頂部 Logo 依星期自動更換。','/')}<div className="p-5"><ImageField label="頁尾品牌 Logo" value={brand.logoUrl} folder="brand" aspectRatio={1} aspectLabel="1:1" outputWidth={1000} onChange={(logoUrl)=>setBrand((c)=>({...c,logoUrl}))} onError={setLocalError}/><div className="mt-5 grid gap-4 md:grid-cols-2">{([['brandName','品牌名稱'],['tagline','品牌標語'],['instagramUrl','Instagram 網址'],['instagramHandle','Instagram 帳號'],['contactText','聯絡說明'],['address','服務地區']] as const).map(([key,label])=><Field key={key} label={label}><input value={brand[key]} onChange={(e)=>setBrand((c)=>({...c,[key]:e.target.value}))} className="apple-input" /></Field>)}<Field label="頁尾品牌介紹" wide><textarea rows={4} value={brand.footerDescription} onChange={(e)=>setBrand((c)=>({...c,footerDescription:e.target.value}))} className="apple-input resize-y" /></Field></div></div><div className="border-t border-black/10 p-5">{actionBar(() => setBrand(content.brand), saveButton('save-brand','brand_content',brand))}</div></div> : null}

        {mode === 'media' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('商店與週年', '管理商店與週年活動目前實際使用的圖片與商店文案。', '/shop')}
            <div className="p-5">
              <ImageField label="商店主視覺" value={pageMedia.shopHero} folder="pages" onChange={(shopHero) => setPageMedia((current) => ({ ...current, shopHero }))} onError={setLocalError} />
              <ImageField label="週年活動主圖" value={pageMedia.anniversaryHero} folder="pages" onChange={(anniversaryHero) => setPageMedia((current) => ({ ...current, anniversaryHero }))} onError={setLocalError} />

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <Field label="商店標題"><input value={pageMedia.shopTitle} onChange={(event) => setPageMedia((current) => ({ ...current, shopTitle: event.target.value }))} className="apple-input" /></Field>
                <Field label="商店說明"><input value={pageMedia.shopSubtitle} onChange={(event) => setPageMedia((current) => ({ ...current, shopSubtitle: event.target.value }))} className="apple-input" /></Field>
              </div>
            </div>
            <div className="border-t border-black/10 p-5">
              {actionBar(() => restorePageMedia(), saveButton('save-media', 'page_media', mediaForCurrentPanel()))}
            </div>
          </div>
        ) : null}

        {mode === 'about' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('關於我們', '管理目前前台實際顯示的首屏、三項理念、服務重點與下方品牌故事。', '/about')}
            <div className="space-y-8 p-5">
              <section>
                <h3 className="mb-4 text-lg font-black">首屏</h3>
                <ImageField label="首屏跑道背景圖" value={pageMedia.aboutPageHero} folder="pages" onChange={(aboutPageHero) => setPageMedia((current) => ({ ...current, aboutPageHero }))} onError={setLocalError} />
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <Field label="首屏小標"><input value={about.heroEyebrow} onChange={(event) => setAbout((current) => ({ ...current, heroEyebrow: event.target.value }))} className="apple-input" /></Field>
                  <Field label="品牌名稱"><input value={about.heroBrandName} onChange={(event) => setAbout((current) => ({ ...current, heroBrandName: event.target.value }))} className="apple-input" /></Field>
                  <Field label="英文主句" wide><input value={about.heroEnglishTitle} onChange={(event) => setAbout((current) => ({ ...current, heroEnglishTitle: event.target.value }))} className="apple-input" /></Field>
                  <Field label="中文主句" wide><input value={about.heroChineseTitle} onChange={(event) => setAbout((current) => ({ ...current, heroChineseTitle: event.target.value }))} className="apple-input" /></Field>
                </div>
              </section>

              <section className="border-t border-black/10 pt-7">
                <h3 className="mb-3 text-lg font-black">三項訓練理念</h3>
                {about.philosophies.map((item, index) => (
                  <div key={index} className="grid gap-3 border-t border-black/10 py-4 md:grid-cols-2">
                    <input value={item.title} onChange={(event) => setAbout((current) => ({ ...current, philosophies: current.philosophies.map((entry, itemIndex) => itemIndex === index ? { ...entry, title: event.target.value } : entry) }))} className="apple-input" placeholder="理念標題" />
                    <input value={item.english} onChange={(event) => setAbout((current) => ({ ...current, philosophies: current.philosophies.map((entry, itemIndex) => itemIndex === index ? { ...entry, english: event.target.value } : entry) }))} className="apple-input" placeholder="英文短句" />
                    <textarea rows={3} value={item.description} onChange={(event) => setAbout((current) => ({ ...current, philosophies: current.philosophies.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry) }))} className="apple-input resize-y md:col-span-2" placeholder="理念說明" />
                  </div>
                ))}
              </section>

              <section className="border-t border-black/10 pt-7">
                <h3 className="mb-3 text-lg font-black">三項服務重點</h3>
                {about.facts.map((item, index) => (
                  <div key={index} className="grid gap-3 border-t border-black/10 py-4 md:grid-cols-2">
                    <input value={item.title} onChange={(event) => setAbout((current) => ({ ...current, facts: current.facts.map((entry, itemIndex) => itemIndex === index ? { ...entry, title: event.target.value } : entry) }))} className="apple-input" />
                    <textarea rows={2} value={item.description} onChange={(event) => setAbout((current) => ({ ...current, facts: current.facts.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry) }))} className="apple-input resize-y" />
                  </div>
                ))}
              </section>

              <section className="border-t border-black/10 pt-7">
                <h3 className="mb-4 text-lg font-black">下方品牌故事</h3>
                <ImageField label="品牌故事背景圖" value={pageMedia.aboutStoryHero} folder="pages" onChange={(aboutStoryHero) => setPageMedia((current) => ({ ...current, aboutStoryHero }))} onError={setLocalError} />
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <Field label="故事小標"><input value={about.eyebrow} onChange={(event) => setAbout((current) => ({ ...current, eyebrow: event.target.value }))} className="apple-input" /></Field>
                  <Field label="故事標題"><input value={about.title} onChange={(event) => setAbout((current) => ({ ...current, title: event.target.value }))} className="apple-input" /></Field>
                  <Field label="故事標題重點" wide><input value={about.titleHighlight} onChange={(event) => setAbout((current) => ({ ...current, titleHighlight: event.target.value }))} className="apple-input" /></Field>
                  <Field label="品牌介紹" wide><textarea rows={5} value={about.description} onChange={(event) => setAbout((current) => ({ ...current, description: event.target.value }))} className="apple-input resize-y" /></Field>
                </div>
              </section>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => { setAbout(content.about); restorePageMedia() }, multiSaveButton('save-about', [{ section: 'about_content', value: about }, { section: 'page_media', value: mediaForCurrentPanel() }]))}</div>
          </div>
        ) : null}

        {mode === 'testimonials' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('學員見證', '首屏、影片、成長路徑主視覺與三段路徑內容集中在這裡；沒有影片時前台會自動收合。', '/testimonials')}
            <div className="p-5">
              <ImageField label="學員見證首屏背景圖" value={pageMedia.testimonialsHero} folder="pages" onChange={(testimonialsHero) => setPageMedia((current) => ({ ...current, testimonialsHero }))} onError={setLocalError} />
              <ImageField label="成長路徑主視覺" value={pageMedia.testimonialPathHero} folder="pages" onChange={(testimonialPathHero) => setPageMedia((current) => ({ ...current, testimonialPathHero }))} onError={setLocalError} />
              <div className="mt-8 grid gap-4 md:grid-cols-2">
              <VideoField
                label="學員見證影片"
                value={testimonials.videoUrl}
                onChange={(videoUrl) => setTestimonials((current) => ({ ...current, videoUrl }))}
                onError={setLocalError}
              />
              <label className="md:col-span-2 flex items-center gap-3 rounded-lg border border-black/10 bg-apple-gray-50 px-4 py-3 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={testimonials.videoEnabled}
                  onChange={(event) => setTestimonials((current) => ({ ...current, videoEnabled: event.target.checked }))}
                  className="h-4 w-4"
                />
                在學員見證頁顯示影片
              </label>
              {([
                ['eyebrow', '首屏小標'],
                ['title', '首屏標題'],
                ['description', '首屏說明'],
                ['videoTitle', '影片標題'],
                ['videoDescription', '影片說明'],
                ['pathLabel', '成長路徑小標'],
                ['pathTitle', '成長路徑標題'],
                ['pathDescription', '成長路徑說明'],
              ] as const).map(([key, label]) => (
                <Field key={key} label={label} wide={['description', 'videoDescription', 'pathTitle', 'pathDescription'].includes(key)}>
                  {['description', 'videoDescription', 'pathDescription'].includes(key) ? (
                    <textarea rows={4} value={testimonials[key]} onChange={(event) => setTestimonials((current) => ({ ...current, [key]: event.target.value }))} className="apple-input resize-y" />
                  ) : (
                    <input value={testimonials[key]} onChange={(event) => setTestimonials((current) => ({ ...current, [key]: event.target.value }))} className="apple-input" />
                  )}
                </Field>
              ))}
              <div className="md:col-span-2">
                <h3 className="mb-3 font-black">主視覺內的三段成長路徑</h3>
                {testimonials.themes.map((item, index) => (
                  <div key={index} className="grid gap-3 border-t border-black/10 py-4 md:grid-cols-2">
                    <input value={item.title} onChange={(event) => setTestimonials((current) => ({ ...current, themes: current.themes.map((theme, themeIndex) => themeIndex === index ? { ...theme, title: event.target.value } : theme) }))} className="apple-input" />
                    <input value={item.description} onChange={(event) => setTestimonials((current) => ({ ...current, themes: current.themes.map((theme, themeIndex) => themeIndex === index ? { ...theme, description: event.target.value } : theme) }))} className="apple-input" />
                  </div>
                ))}
              </div>
            </div>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => { setTestimonials(content.testimonials); restorePageMedia() }, multiSaveButton('save-testimonials', [{ section: 'testimonials_content', value: testimonials }, { section: 'page_media', value: mediaForCurrentPanel() }]))}</div>
          </div>
        ) : null}

        {mode === 'achievements' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('榮耀徽章', '管理榮耀徽章頁面目前使用的主視覺、系列文案、紀念卡與申請說明。', '/achievements')}
            <div className="space-y-8 p-5">
              <section>
                <h3 className="mb-4 text-lg font-black">首屏與起源</h3>
                <ImageField label="榮耀徽章首屏圖片" value={achievements.heroImage} folder="pages" onChange={(heroImage) => setAchievements((current) => ({ ...current, heroImage }))} onError={setLocalError} />
                <ImageField label="THE ORIGIN 圖片" value={achievements.originImage} folder="pages" aspectRatio={6 / 7} aspectLabel="6:7" onChange={(originImage) => setAchievements((current) => ({ ...current, originImage }))} onError={setLocalError} />
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {([['heroLabel', '首屏小標'], ['heroTitle', '首屏標題（可用換行）'], ['heroStrapline', '首屏短句'], ['heroDescription', '首屏說明'], ['originLabel', '起源小標'], ['originTitle', '起源標題'], ['collectionLabel', '系列小標'], ['collectionTitle', '系列標題'], ['collectionDescription', '系列說明']] as const).map(([key, label]) => (
                    <Field key={key} label={label} wide={['heroTitle', 'heroDescription', 'originTitle', 'collectionDescription'].includes(key)}>
                      {['heroDescription', 'collectionDescription'].includes(key) ? <textarea rows={3} value={achievements[key]} onChange={(event) => setAchievements((current) => ({ ...current, [key]: event.target.value }))} className="apple-input resize-y" /> : <input value={achievements[key]} onChange={(event) => setAchievements((current) => ({ ...current, [key]: event.target.value }))} className="apple-input" />}
                    </Field>
                  ))}
                  <Field label="起源段落（每行一段）" wide><textarea rows={8} value={achievements.originParagraphs.join('\n')} onChange={(event) => setAchievements((current) => ({ ...current, originParagraphs: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 5) }))} className="apple-input resize-y" /></Field>
                </div>
              </section>

              <section className="border-t border-black/10 pt-7">
                <h3 className="mb-3 text-lg font-black">全系列五款徽章</h3>
                <div className="space-y-4">
                  {achievements.badges.map((badge, index) => (
                    <div key={badge.slug} className="rounded-xl border border-black/10 bg-apple-gray-50 p-4">
                      <ImageField label={english ? `${index + 1}. ${displayText(badge.standard)} image` : `${index + 1}. ${badge.standard}圖片`} value={badge.image} folder="pages" aspectRatio={2 / 3} aspectLabel="2:3" onChange={(image) => setAchievements((current) => ({ ...current, badges: current.badges.map((item, itemIndex) => itemIndex === index ? { ...item, image } : item) }))} onError={setLocalError} />
                      <div className="grid gap-3 md:grid-cols-2">
                        <input value={badge.standard} onChange={(event) => setAchievements((current) => ({ ...current, badges: current.badges.map((item, itemIndex) => itemIndex === index ? { ...item, standard: event.target.value } : item) }))} className="apple-input" placeholder="達標標準" />
                        <input value={badge.name} onChange={(event) => setAchievements((current) => ({ ...current, badges: current.badges.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item) }))} className="apple-input" placeholder="徽章名稱" />
                        <textarea rows={3} value={badge.description} onChange={(event) => setAchievements((current) => ({ ...current, badges: current.badges.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item) }))} className="apple-input resize-y" placeholder="設計說明" />
                        <textarea rows={3} value={badge.story} onChange={(event) => setAchievements((current) => ({ ...current, badges: current.badges.map((item, itemIndex) => itemIndex === index ? { ...item, story: event.target.value } : item) }))} className="apple-input resize-y" placeholder="象徵故事" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="border-t border-black/10 pt-7">
                <h3 className="mb-3 text-lg font-black">BQ Pride 與紀念卡</h3>
                <ImageField label="BQ Pride 主圖" value={achievements.bqImage} folder="pages" onChange={(bqImage) => setAchievements((current) => ({ ...current, bqImage }))} onError={setLocalError} />
                <ImageField label="如何取得主圖" value={achievements.howToImage} folder="pages" aspectRatio={1} aspectLabel="1:1" onChange={(howToImage) => setAchievements((current) => ({ ...current, howToImage }))} onError={setLocalError} />
                <div className="grid gap-4 md:grid-cols-2">
                  {([['bqLabel', 'BQ 小標'], ['bqTitle', 'BQ 標題'], ['bqSubtitle', 'BQ 副標'], ['bqDescription', 'BQ 說明'], ['bqQualification', 'BQ 申請資格'], ['milestoneLabel', '紀念卡小標'], ['milestoneTitle', '紀念卡標題'], ['milestoneDescription', '紀念卡說明'], ['howToLabel', '申請方式小標'], ['howToTitle', '申請方式標題'], ['verifiedTitle', '核對標題'], ['verifiedDescription', '核對說明'], ['accountTitle', '帳戶區標題'], ['accountDescription', '帳戶區說明'], ['accountCta', '帳戶按鈕文字']] as const).map(([key, label]) => (
                    <Field key={key} label={label} wide={['bqDescription', 'bqQualification', 'milestoneDescription', 'howToTitle', 'verifiedDescription', 'accountDescription'].includes(key)}>
                      {['bqDescription', 'bqQualification', 'milestoneDescription', 'verifiedDescription', 'accountDescription'].includes(key) ? <textarea rows={3} value={achievements[key]} onChange={(event) => setAchievements((current) => ({ ...current, [key]: event.target.value }))} className="apple-input resize-y" /> : <input value={achievements[key]} onChange={(event) => setAchievements((current) => ({ ...current, [key]: event.target.value }))} className="apple-input" />}
                    </Field>
                  ))}
                  <Field label="申請步驟（每行一項）" wide><textarea rows={6} value={achievements.howToSteps.join('\n')} onChange={(event) => setAchievements((current) => ({ ...current, howToSteps: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 5) }))} className="apple-input resize-y" /></Field>
                  <Field label="申請補充說明" wide><textarea rows={4} value={achievements.howToNote} onChange={(event) => setAchievements((current) => ({ ...current, howToNote: event.target.value }))} className="apple-input resize-y" /></Field>
                </div>
                <div className="mt-5 grid gap-4 xl:grid-cols-2 [&>div]:pt-0">
                  {achievements.milestones.map((item, index) => <ImageField key={index} label={english ? `Milestone card ${index + 1}` : `紀念卡 ${index + 1}`} value={item.image} folder="pages" aspectRatio={3 / 4} aspectLabel="3:4" onChange={(image) => setAchievements((current) => ({ ...current, milestones: current.milestones.map((entry, itemIndex) => itemIndex === index ? { ...entry, image } : entry) }))} onError={setLocalError} />)}
                </div>
              </section>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => setAchievements(content.achievements), saveButton('save-achievements', 'achievements_content', achievements))}</div>
          </div>
        ) : null}

        {mode === 'anniversary' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('週年活動', '管理週年活動頁目前展示的文案與意向表單提示；活動報名資料仍由既有表單流程處理。', '/anniversary')}
            <div className="grid gap-4 p-5 md:grid-cols-2">
              {([['label', '活動小標'], ['title', '活動標題'], ['status', '活動狀態'], ['subtitle', '活動說明'], ['noticeTitle', '狀態小標'], ['noticeDescription', '狀態說明'], ['secondaryCta', '返回按鈕'], ['contactCta', 'Instagram 按鈕'], ['formCta', '查看課程按鈕'], ['formLabel', '表單小標'], ['formTitle', '表單標題'], ['formDescription', '表單說明'], ['companionLabel', '同行人數欄位']] as const).map(([key, label]) => (
                <Field key={key} label={label} wide={['subtitle', 'noticeDescription', 'formDescription'].includes(key)}>
                  {['subtitle', 'noticeDescription', 'formDescription'].includes(key) ? <textarea rows={4} value={anniversary[key]} onChange={(event) => setAnniversary((current) => ({ ...current, [key]: event.target.value }))} className="apple-input resize-y" /> : <input value={anniversary[key]} onChange={(event) => setAnniversary((current) => ({ ...current, [key]: event.target.value }))} className="apple-input" />}
                </Field>
              ))}
              <Field label="亮點（每行一項）" wide><textarea rows={4} value={anniversary.highlights.join('\n')} onChange={(event) => setAnniversary((current) => ({ ...current, highlights: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 6) }))} className="apple-input resize-y" /></Field>
              <Field label="同行人數選項（每行一項）" wide><textarea rows={4} value={anniversary.companionOptions.join('\n')} onChange={(event) => setAnniversary((current) => ({ ...current, companionOptions: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 8) }))} className="apple-input resize-y" /></Field>
            </div>
            <div className="border-t border-black/10 p-5">{actionBar(() => setAnniversary(content.anniversary), saveButton('save-anniversary', 'anniversary_content', anniversary))}</div>
          </div>
        ) : null}

        {mode === 'seasons' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('季度設定', '每一季獨立保留課程與報名資料。複製下一季後可先編輯草稿，確認後再切換前台。', '/courses')}
            <div className="flex flex-col gap-3 border-b border-black/10 bg-apple-gray-50 p-5 sm:flex-row sm:items-end sm:justify-between">
              <Field label="作為複製來源的季度">
                <select value={selectedSeasonId} onChange={(event) => setSelectedSeasonId(event.target.value)} className="apple-input min-w-56">
                  {seasons.map((season) => <option key={season.id} value={season.id}>{season.name}</option>)}
                </select>
              </Field>
              <button type="button" disabled={!selectedSeason || seasonActionPending} onClick={createNextSeason} className="apple-button-primary gap-2 px-5 py-3 disabled:opacity-40"><Copy className="h-4 w-4" />複製建立下一季</button>
            </div>
            <div className="divide-y divide-black/10">
              {seasons.map((season) => (
                <article key={season.id} className="grid gap-5 p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-black text-apple-gray-900">{season.name}</h3>
                      <span className="rounded-full bg-apple-gray-100 px-3 py-1 text-xs font-bold text-apple-gray-700">{season.code}</span>
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${season.isCurrent ? 'bg-emerald-100 text-emerald-800' : 'bg-violet-50 text-violet-700'}`}>{season.isCurrent ? '前台招生季度' : courseSeasonStatusLabels[season.status]}</span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                      <div><p className="text-xs font-bold text-apple-gray-500">報名記錄</p><p className="mt-1 text-lg font-black">{season.registrationCount}</p></div>
                      <div><p className="text-xs font-bold text-apple-gray-500">已確認入帳</p><p className="mt-1 text-lg font-black text-emerald-700">{season.approvedCount}</p></div>
                      <div><p className="text-xs font-bold text-apple-gray-500">已回報，待人工核對</p><p className="mt-1 text-lg font-black text-blue-700">{season.pendingReviewCount}</p></div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center [&>button]:min-h-[50px] [&>button]:shrink-0 [&>button]:whitespace-nowrap">
                    <select disabled={season.status === 'archived'} value={season.status} onChange={(event) => updateSeasonStatus(season, event.target.value as CourseSeasonStatus)} className="apple-input min-w-32 sm:w-40 sm:shrink-0" aria-label={english ? `Update ${displayText(season.name)} status` : `更新 ${season.name} 狀態`}>
                      {Object.entries(courseSeasonStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <button type="button" onClick={() => { setSelectedSeasonId(season.id); changeMode('courses') }} className="apple-button-outline px-4 py-2.5">管理這季課程</button>
                    {!season.isCurrent && season.status !== 'archived' ? <button type="button" onClick={() => activateSeason(season)} className="apple-button-primary gap-2 px-4 py-2.5"><CheckCircle2 className="h-4 w-4" />設為前台招生</button> : null}
                    <button type="button" onClick={() => deleteSeason(season)} disabled={seasonActionPending || season.isCurrent || ['enrolling', 'active', 'archived'].includes(season.status) || season.registrationCount > 0} title="僅可刪除非招生中、非進行中且無營運紀錄的季度；有紀錄請封存" aria-label={english ? `Delete ${displayText(season.name)}` : `刪除 ${season.name}`} className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-40"><Trash2 className="h-4 w-4" />刪除季度</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}

        {mode === 'courses' && selectedSeason ? (
          <div className="rounded-lg border border-black/10 bg-white md:overflow-hidden">
            {panelHeader(english ? `${displayText(selectedSeason.name)} classes` : `${selectedSeason.name}課程資料`, selectedSeason.isCurrent ? '儲存後會同步發布到首頁、訓練課程、日程表、課程詳情與報名頁。' : selectedSeason.status === 'archived' ? '封存季度僅供查閱，不再接受修改。' : '這是非當前季度，儲存只會更新這一季，不影響前台。', '/courses')}
            <div className="border-b border-black/10 bg-apple-gray-50 p-5">
              <div className="grid gap-4 lg:grid-cols-[minmax(180px,.7fr)_minmax(280px,1.3fr)_auto] lg:items-end">
                <Field label="管理季度"><select value={selectedSeasonId} onChange={(e) => { if (!confirmLeaveCourse()) return; setSelectedSeasonId(e.target.value); setCourseMessage('') }} className="apple-input">{seasons.map((season) => <option key={season.id} value={season.id}>{season.name}{season.isCurrent ? '（前台招生）' : ''}</option>)}</select></Field>
                <Field label="這一季的課程"><select value={selectedSlug} onChange={(e) => { if (!confirmLeaveCourse()) return; setSelectedSlug(e.target.value); setCourseMessage('') }} className="apple-input" disabled={!seasonCourses.length}>{seasonCourses.length ? seasonCourses.map((course) => <option key={course.slug} value={course.slug}>{course.name}</option>) : <option value="">尚未建立課程</option>}</select></Field>
                <fieldset disabled={selectedSeason.status === 'archived'} className="grid grid-cols-3 gap-2 disabled:opacity-40">
                  <button type="button" onClick={() => setShowNewCourse((current) => !current)} className="apple-button-primary gap-1 px-3 py-3 text-sm"><Plus className="h-4 w-4" />新增</button>
                  <button type="button" onClick={duplicateSeasonCourse} disabled={!selectedCourse} className="apple-button-outline gap-1 px-3 py-3 text-sm disabled:opacity-40"><Copy className="h-4 w-4" />複製</button>
                  <button type="button" onClick={deleteSeasonCourse} disabled={!selectedCourse} className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-3 text-sm font-bold text-red-700 disabled:opacity-40"><Trash2 className="h-4 w-4" />刪除</button>
                </fieldset>
              </div>
              {showNewCourse && selectedSeason.status !== 'archived' ? (
                <div className="mt-4 grid gap-3 rounded-lg border border-black/10 bg-white p-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,.7fr)_auto] md:items-end">
                  <Field label="新課程名稱"><input value={newCourseName} onChange={(event) => setNewCourseName(event.target.value)} className="apple-input" maxLength={180} placeholder="例如 2026 好運跑步訓練營 X 週一台北夜跑班" /></Field>
                  <Field label="介紹版型"><select value={newCourseTemplateSlug} onChange={(event) => setNewCourseTemplateSlug(event.target.value)} className="apple-input">{courses.map((course) => <option key={course.slug} value={course.slug}>{course.name}</option>)}</select></Field>
                  <button type="button" onClick={createSeasonCourse} className="apple-button-primary gap-2 px-5 py-3"><Plus className="h-4 w-4" />建立課程</button>
                  <p className="text-xs font-semibold leading-5 text-apple-gray-500 md:col-span-3">版型只繼承課程介紹架構；名稱、星期、城市、日期、教練、名額與價格都可獨立修改。新課程完成設定前預設不對外顯示。</p>
                </div>
              ) : null}
            </div>
            <div className="border-b border-black/10 bg-white p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="font-black text-apple-gray-900">課表顯示順序</h3>
                  <p className="mt-1 text-sm leading-6 text-apple-gray-500">同一個星期內，用上移、下移排好前台課表由上到下的順序。手機版與電腦版課表使用同一個順序。按下儲存課表順序後才會更新前台。</p>
                </div>
                <button
                  type="button"
                  disabled={!seasonCourses.length || selectedSeason.status === 'archived'}
                  onClick={() => setScheduleOrder((current) => current ? null : [...seasonCourses].sort(compareCourses).map((course) => ({ slug: course.slug, name: course.name, weekday: normalizeWeekday(course.weekday) })))}
                  className="apple-button-outline min-h-11 shrink-0 px-4 py-2.5 disabled:opacity-40"
                >
                  {scheduleOrder ? '收合課表順序' : '調整課表顯示順序'}
                </button>
              </div>
              {scheduleOrder ? (
                <div className="mt-4 space-y-4">
                  {orderedWeekdays.map((weekday) => {
                    const rows = scheduleOrder.filter((row) => row.weekday === weekday)
                    if (!rows.length) return null
                    return (
                      <section key={weekday}>
                        <h4 className="text-sm font-black text-apple-gray-700">{weekday}</h4>
                        <ol className="mt-2 space-y-2">
                          {rows.map((row, index) => (
                            <li key={row.slug} className="flex flex-col gap-2 rounded-lg border border-black/10 bg-apple-gray-50 px-3 py-2 sm:flex-row sm:items-center">
                              <span className="w-6 shrink-0 text-center text-xs font-black text-apple-gray-400">{index + 1}</span>
                              <span className="min-w-0 flex-1 break-words text-sm font-bold text-apple-gray-900">{row.name}</span>
                              <div className="grid grid-cols-2 gap-2 sm:flex">
                                <button type="button" disabled={index === 0} aria-label={`上移${row.name}`} onClick={() => moveScheduleCourse(row.slug, -1)} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-black/15 bg-white px-3 text-sm font-bold text-apple-gray-800 disabled:opacity-25">上移</button>
                                <button type="button" disabled={index === rows.length - 1} aria-label={`下移${row.name}`} onClick={() => moveScheduleCourse(row.slug, 1)} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-black/15 bg-white px-3 text-sm font-bold text-apple-gray-800 disabled:opacity-25">下移</button>
                              </div>
                            </li>
                          ))}
                        </ol>
                      </section>
                    )
                  })}
                  <button type="button" disabled={selectedSeason.status === 'archived' || seasonActionPending} onClick={() => void saveScheduleOrder()} className="apple-button-primary min-h-11 px-5 py-3 disabled:opacity-40">儲存課表順序</button>
                </div>
              ) : null}
            </div>
            {selectedSeason.status === 'archived' ? <p role="status" className="bg-amber-50 p-5 text-sm font-bold text-amber-900">此季度已封存，課程與報名資料僅供查閱，已停止同步與修改。</p> : null}
            {selectedCourse ? (
            <fieldset disabled={selectedSeason.status === 'archived'} className="grid gap-4 p-5 md:grid-cols-2 disabled:opacity-70">
              <label className="flex items-center gap-3 text-sm font-bold md:col-span-2"><input type="checkbox" checked={draft.includeSeasonInName !== false} onChange={e => setDraft(current => ({ ...current, includeSeasonInName: e.target.checked }))} />{english ? 'Automatically prefix the course name with the year and quarter (turn off for special courses)' : '課程名稱自動加上年份與季度（非常規課程可取消）'}</label>
              <Field label="課程名稱"><input value={String(draft.name ?? '')} onChange={(e) => setDraft((current) => ({ ...current, name: e.target.value }))} className="apple-input" /></Field>
              <Field label={english ? 'Timetable display name' : '課表顯示名稱'}><input value={String(draft.timetableName ?? '')} onChange={(e) => setDraft((current) => ({ ...current, timetableName: e.target.value }))} className="apple-input" maxLength={180} placeholder={english ? 'Leave blank to hide the year and quarter automatically' : '留白時自動隱藏年份與季度，例如週一竹北夜跑'} /><p className="mt-2 text-xs leading-5 text-apple-gray-500">{english ? 'Shown on the desktop and mobile timetable. Enrollment and attendance keep the original class name.' : '用於手機及電腦課表；報名與考勤仍保留原本的完整班名。'}</p></Field>
              {selectedCourse ? (
                <CourseScheduleBadgeFields
                  badge={draft.scheduleBadge}
                  previewSlug={selectedCourse.slug}
                  english={english}
                  sampleCourse={{
                    name: String(draft.name || selectedCourse.name || ''),
                    timetableName: String(draft.timetableName ?? ''),
                    classTime: String(draft.classTime ?? ''),
                    location: String(draft.location ?? ''),
                    meetingPoint: String(draft.meetingPoint ?? ''),
                    publicPricing: publicPricingSummary(draftBilling),
                  }}
                  onChange={(scheduleBadge) => setDraft((current) => ({ ...current, scheduleBadge }))}
                />
              ) : null}
              <div className="md:col-span-2">
                <CourseDataChoiceFields
                  weekday={String(draft.weekday ?? '')}
                  classTime={String(draft.classTime ?? '')}
                  meetingPoint={String(draft.meetingPoint ?? '')}
                  targetAudience={String(draft.targetAudience ?? '')}
                  focus={String(draft.focus ?? '')}
                  classTimes={classTimeChoices}
                  meetingPoints={meetingPointChoices}
                  onWeekday={(weekday) => setDraft((current) => ({ ...current, weekday }))}
                  onClassTime={(classTime) => setDraft((current) => ({ ...current, classTime }))}
                  onMeetingPoint={(meetingPoint) => setDraft((current) => ({ ...current, meetingPoint }))}
                  onTargetAudience={(targetAudience) => setDraft((current) => ({ ...current, targetAudience }))}
                  onFocus={(focus) => setDraft((current) => ({ ...current, focus }))}
                />
              </div>
              <Field label="城市 / 地點"><input value={String(draft.location ?? '')} onChange={(e) => setDraft((current) => ({ ...current, location: e.target.value }))} className="apple-input" /></Field>
              <div className="min-w-0">
                <span className="mb-2 block text-xs font-bold text-apple-gray-500">課程週期</span>
                <CoursePeriodDateFields
                  period={String(draft.period ?? '')}
                  seasonCode={selectedSeason.code}
                  onChange={(period) => setDraft((current) => ({ ...current, period }))}
                />
                <span className="mt-1 block text-xs font-semibold text-apple-gray-500">停課日期不用打在這裡，到下方計價設定點選即可。</span>
              </div>
              <Field label="簽到判定開始時間"><input type="time" value={String(draft.startTime ?? '')} onChange={(e) => setDraft((current) => ({ ...current, startTime: e.target.value, timeZone: 'Asia/Taipei' }))} className="apple-input" /><span className="mt-1 block text-xs font-semibold text-apple-gray-500">{english ? `Coach check-in uses Taiwan time (${APP_TIME_ZONE_LABEL}).` : `固定使用台灣時間（${APP_TIME_ZONE_LABEL}），供教練本人到課簽到判定。`}</span></Field>
              <Field label="費用說明"><input value={String(draft.feeNote ?? '')} onChange={(e) => setDraft((current) => ({ ...current, feeNote: e.target.value }))} className="apple-input" /></Field>
              <Field label="班級名額"><input type="number" min={1} max={500} value={draftCapacity} onChange={(e) => setDraftCapacity(Number(e.target.value))} className="apple-input" /></Field>
              <details className="rounded-lg border border-black/10 bg-apple-gray-50 md:col-span-2">
                <summary className="cursor-pointer list-none px-4 py-4 font-black text-apple-gray-900">官網課程介紹文案</summary>
                <div className="grid gap-4 border-t border-black/10 p-4 md:grid-cols-2">
                  <Field label="季度英文小標（留白則依季度自動更新）"><input value={String(draft.customCampaignLabel ?? '')} placeholder={courseSeasonCampaignLabel(selectedSeason?.code ?? '')} onChange={(e) => setDraft((current) => ({ ...current, customCampaignLabel: e.target.value, campaignLabel: e.target.value || courseSeasonCampaignLabel(selectedSeason?.code ?? '') }))} className="apple-input" /></Field>
                  <Field label="課程主標語"><input value={String(draft.slogan ?? '')} onChange={(e) => setDraft((current) => ({ ...current, slogan: e.target.value }))} className="apple-input" /></Field>
                  <Field label="本期訓練重點（每行一項，最多三項）" wide><textarea rows={4} value={(draft.trainingItems ?? []).join('\n')} onChange={(e) => setDraft((current) => ({ ...current, trainingItems: e.target.value.split('\n').slice(0, 3) }))} className="apple-input resize-y" /></Field>
                  <Field label="開班提醒" wide><input value={String(draft.enrollmentNote ?? '')} onChange={(e) => setDraft((current) => ({ ...current, enrollmentNote: e.target.value }))} className="apple-input" placeholder="沒有提醒時可留空" /></Field>
                  <p className="text-xs font-semibold leading-5 text-apple-gray-500 md:col-span-2">以上文案與課程名稱、適合對象會同步到本班課程詳情頂部。儲存當前招生季度後即可在前台查看。</p>
                </div>
              </details>
              <CourseRegistrationQuestionEditor value={draft.registrationQuestion} onChange={value => setDraft(current => ({ ...current, registrationQuestion: value }))} />
              <div className="border-y border-black/10 py-5 md:col-span-2">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div><h3 className="font-black text-apple-gray-900">報名計價設定</h3><p className="mt-1 text-sm leading-6 text-apple-gray-500">實際收費課次會直接決定插班堂數；課程開始後，學員必須選擇本期計費起始課次。點選週期裡的一天即可標成停課，不必手填日期。價格仍用原本的規則，點選不會重算。</p></div>
                  <button type="button" onClick={rebuildBillingDates} className="apple-button-outline shrink-0 gap-2 px-4 py-2.5"><CalendarRange className="h-4 w-4" />依課程週期重建日期</button>
                </div>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <CourseSessionDayPicker period={String(draft.period ?? '')} seasonCode={selectedSeason.code} sessionDates={draftBilling.sessionDates} onChange={applySessionMark} />
                    <details className="mt-3 rounded-2xl border border-black/10 bg-apple-gray-50">
                      <summary className="cursor-pointer px-4 py-3 text-sm font-black">進階：手動修正收費日期</summary>
                      <div className="px-4 pb-4">
                        <textarea rows={7} value={draftBilling.sessionDates.join('\n')} onChange={(e) => setDraftBilling((current) => ({ ...current, scheduleReady: true, sessionDates: [...new Set(e.target.value.split(/[\s,，]+/).map((date) => date.trim()).filter(Boolean))].sort() }))} className="apple-input resize-y font-mono text-sm" aria-label="實際收費課次日期，每行一個" />
                      </div>
                    </details>
                  </div>
                  <Field label="舊生整季價格"><input type="number" min={0} step={50} value={draftBilling.returningFullPrice} onChange={(e) => setDraftBilling((current) => ({ ...current, returningFullPrice: Number(e.target.value) }))} className="apple-input" /></Field>
                  <Field label="新生整季價格"><input type="number" min={0} step={50} value={draftBilling.newFullPrice} onChange={(e) => setDraftBilling((current) => ({ ...current, newFullPrice: Number(e.target.value) }))} className="apple-input" /></Field>
                  <Field label="舊生插班每堂"><input type="number" min={0} step={50} value={draftBilling.returningLateRate} onChange={(e) => setDraftBilling((current) => ({ ...current, returningLateRate: Number(e.target.value) }))} className="apple-input" /></Field>
                  <Field label="有推薦人插班每堂"><input type="number" min={0} step={50} value={draftBilling.referredLateRate} onChange={(e) => setDraftBilling((current) => ({ ...current, referredLateRate: Number(e.target.value) }))} className="apple-input" /></Field>
                  <Field label="無推薦人插班每堂"><input type="number" min={0} step={50} value={draftBilling.standardLateRate} onChange={(e) => setDraftBilling((current) => ({ ...current, standardLateRate: Number(e.target.value) }))} className="apple-input" /></Field>
                  <Field label="全期收費截止堂次"><input type="number" min={1} max={20} value={draftBilling.regularUntilSessionNumber} onChange={(e) => setDraftBilling((current) => ({ ...current, regularUntilSessionNumber: Number(e.target.value) }))} className="apple-input" /><p className="mt-1 text-xs text-apple-gray-500">從此堂次（含）之前開始上課採整季價格，之後依插班每堂價格計費。</p></Field>
                  <Field label="報價保留時數"><input type="number" min={1} max={168} value={draftBilling.priceLockHours} onChange={(e) => setDraftBilling((current) => ({ ...current, priceLockHours: Number(e.target.value) }))} className="apple-input" /></Field>
                  <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={draftBilling.scheduleReady} onChange={(e) => setDraftBilling((current) => ({ ...current, scheduleReady: e.target.checked }))} className="h-4 w-4" />啟用本班自動計價</label>
                </div>
              </div>
              <fieldset className="md:col-span-2">
                <legend className="mb-2 text-xs font-bold text-apple-gray-500">本課程教練</legend>
                <p className="text-xs leading-5 text-apple-gray-500">勾選要帶這門課的教練，再用上移、下移排好前台「本課程教練」的順序。這個順序只屬於這一班；團隊頁的「儲存教練排序」不會改它。照片、姓名與介紹仍由超級管理員統一維護。按下儲存後才會更新前台。</p>
                <div className="mt-4">
                  <h3 className="text-sm font-black text-apple-gray-900">這一班的顯示順序</h3>
                  {(draft.coachKeys ?? []).length ? (
                    <ol className="mt-2 space-y-2">
                      {(draft.coachKeys ?? []).map((coachKey, index, keys) => {
                        const coach = content.coachProfiles[coachKey]
                        const name = coach?.displayName || coachKey
                        return (
                          <li key={coachKey} className="flex items-center gap-2 rounded-lg border border-black/10 bg-white px-3 py-2">
                            <span className="w-6 shrink-0 text-center text-xs font-black text-apple-gray-400">{index + 1}</span>
                            <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm font-bold text-apple-gray-900">
                              <input
                                type="checkbox"
                                checked
                                onChange={() => setClassCoachSelected(coachKey, false)}
                                className="h-4 w-4"
                              />
                              <span className="min-w-0 truncate">{name}</span>
                            </label>
                            <button type="button" disabled={index === 0} aria-label={english ? `Move ${displayText(name)} up` : `上移${name}`} onClick={() => moveClassCoach(coachKey, -1)} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-black/15 px-3 text-sm font-bold text-apple-gray-800 disabled:opacity-25">上移</button>
                            <button type="button" disabled={index === keys.length - 1} aria-label={english ? `Move ${displayText(name)} down` : `下移${name}`} onClick={() => moveClassCoach(coachKey, 1)} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-black/15 px-3 text-sm font-bold text-apple-gray-800 disabled:opacity-25">下移</button>
                          </li>
                        )
                      })}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm leading-6 text-apple-gray-500">尚未選擇教練。勾選下方教練後，就可以調整順序。</p>
                  )}
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-black text-apple-gray-900">可加入這一班的教練</h3>
                  <div className="mt-2 grid gap-2 border-y border-black/10 py-3 sm:grid-cols-2 xl:grid-cols-3">
                    {Object.values(content.coachProfiles).filter((coach) => coach.published && !(draft.coachKeys ?? []).includes(coach.coachKey)).map((coach) => (
                      <label key={coach.coachKey} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm font-bold text-apple-gray-700 transition hover:bg-apple-gray-50">
                        <input
                          type="checkbox"
                          checked={false}
                          onChange={() => setClassCoachSelected(coach.coachKey, true)}
                          className="h-4 w-4"
                        />
                        <span className="min-w-0 truncate">{coach.displayName}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>
              <div className="md:col-span-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3"><p className="text-sm font-black text-emerald-900">報名方式：網站內建報名表</p><p className="mt-1 text-sm leading-6 text-emerald-800">發布後，「立即報名」會進入本課程的網站報名頁，不再使用 Google 表單。</p></div>
              <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={draft.active !== false} onChange={(e) => setDraft((current) => ({ ...current, active: e.target.checked }))} className="h-4 w-4" />這門課程對外顯示</label>
              <div className="flex flex-wrap gap-2 md:col-span-2">
                {restoreButton(restoreSelectedCourse)}
                <button type="button" onClick={saveCourse} className="apple-button-primary gap-2"><Save className="h-4 w-4" />{selectedSeason.isCurrent ? '儲存並發布至課程與日程表' : '儲存這季課程'}</button>
              </div>
              {courseMessage ? <p className="md:col-span-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{courseMessage}</p> : null}
            </fieldset>
            ) : (
              <div className="p-10 text-center"><h3 className="text-lg font-black text-apple-gray-900">這一季尚未建立課程</h3><p className="mt-2 text-sm text-apple-gray-500">點擊上方「新增」，即可從介紹版型建立全新的班級。</p></div>
            )}
          </div>
        ) : null}
      </div>
    </section>
  )
}
