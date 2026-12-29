'use client'

import Image from 'next/image'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  GripVertical,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react'
import { courseSeasonStatusLabels, type CourseSeason, type CourseSeasonStatus } from '@/lib/course-seasons'
import { compareCourses, normalizeWeekday, orderedWeekdays } from '@/lib/course-sort'
import { CourseDataEditor } from '@/components/admin/CourseDataEditor'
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
import CroppableImageInput from '@/components/admin/CroppableImageInput'
import CourseCoachAvatar from '@/components/CourseCoachAvatar'
import { Field, ImageField, VideoField, type CourseSummary } from '@/components/admin/admin-content-fields'
import type { CourseBillingConfig } from '@/lib/course-pricing'

type ContentMode = 'overview' | 'hero' | 'home' | 'activities' | 'schedule' | 'team' | 'seasons' | 'brand' | 'media' | 'about' | 'testimonials' | 'achievements' | 'anniversary' | 'courses'

export function AdminContentManagerView({
  content,
  courses,
  seasons,
  scope,
  onBack,
  english,
  displayText,
  mode,
  slides,
  setSlides,
  activities,
  setActivities,
  brand,
  setBrand,
  home,
  setHome,
  about,
  setAbout,
  coursesPage,
  setCoursesPage,
  testimonials,
  setTestimonials,
  team,
  setTeam,
  achievements,
  setAchievements,
  anniversary,
  setAnniversary,
  coachDrafts,
  setCoachDrafts,
  draggedCoach,
  setDraggedCoach,
  orderedCoachKeys,
  moveCoach,
  pageMedia,
  setPageMedia,
  selectedSeasonId,
  setSelectedSeasonId,
  selectedSlug,
  setSelectedSlug,
  draft,
  setDraft,
  draftCapacity,
  setDraftCapacity,
  draftBilling,
  setDraftBilling,
  classTimeChoices,
  meetingPointChoices,
  isUploading,
  localError,
  setLocalError,
  courseMessage,
  setCourseMessage,
  showNewCourse,
  setShowNewCourse,
  scheduleOrder,
  setScheduleOrder,
  newCourseName,
  setNewCourseName,
  seasonActionPending,
  newCourseTemplateSlug,
  setNewCourseTemplateSlug,
  selectedSeason,
  seasonCourses,
  selectedCourse,
  contentDirty,
  changeMode,
  confirmLeaveCourse,
  deleteSeason,
  addHeroImage,
  moveSlide,
  setClassCoachSelected,
  moveScheduleCourse,
  saveScheduleOrder,
  moveClassCoach,
  saveCourse,
  createNextSeason,
  createSeasonCourse,
  duplicateSeasonCourse,
  deleteSeasonCourse,
  rebuildBillingDates,
  applySessionMark,
  restoreSelectedCourse,
  activateSeason,
  updateSeasonStatus,
  mediaForCurrentPanel,
  restorePageMedia,
  saveButton,
  multiSaveButton,
  actionBar,
  saveCoachProfile,
  panelHeader,
  groupedModes,
  activeMode
}: {
  content: SiteContent
  courses: CourseSummary[]
  seasons: CourseSeason[]
  scope: 'content' | 'seasons'
  onBack?: () => void
  english: boolean
  displayText: (value: string) => string
  mode: ContentMode
  slides: string[]
  setSlides: React.Dispatch<React.SetStateAction<string[]>>
  activities: HomeActivity[]
  setActivities: React.Dispatch<React.SetStateAction<HomeActivity[]>>
  brand: BrandContent
  setBrand: React.Dispatch<React.SetStateAction<BrandContent>>
  home: HomeContent
  setHome: React.Dispatch<React.SetStateAction<HomeContent>>
  about: AboutContent
  setAbout: React.Dispatch<React.SetStateAction<AboutContent>>
  coursesPage: CoursesPageContent
  setCoursesPage: React.Dispatch<React.SetStateAction<CoursesPageContent>>
  testimonials: TestimonialsContent
  setTestimonials: React.Dispatch<React.SetStateAction<TestimonialsContent>>
  team: TeamContent
  setTeam: React.Dispatch<React.SetStateAction<TeamContent>>
  achievements: AchievementsContent
  setAchievements: React.Dispatch<React.SetStateAction<AchievementsContent>>
  anniversary: AnniversaryContent
  setAnniversary: React.Dispatch<React.SetStateAction<AnniversaryContent>>
  coachDrafts: Record<string, CoachPublicProfile>
  setCoachDrafts: React.Dispatch<React.SetStateAction<Record<string, CoachPublicProfile>>>
  draggedCoach: string | null
  setDraggedCoach: React.Dispatch<React.SetStateAction<string | null>>
  orderedCoachKeys: string[]
  moveCoach: (key: string, target: string) => void
  pageMedia: PageMedia
  setPageMedia: React.Dispatch<React.SetStateAction<PageMedia>>
  selectedSeasonId: string
  setSelectedSeasonId: React.Dispatch<React.SetStateAction<string>>
  selectedSlug: string
  setSelectedSlug: React.Dispatch<React.SetStateAction<string>>
  draft: CourseOverride
  setDraft: React.Dispatch<React.SetStateAction<CourseOverride>>
  draftCapacity: number
  setDraftCapacity: React.Dispatch<React.SetStateAction<number>>
  draftBilling: CourseBillingConfig
  setDraftBilling: React.Dispatch<React.SetStateAction<CourseBillingConfig>>
  classTimeChoices: string[]
  meetingPointChoices: string[]
  isUploading: boolean
  localError: string
  setLocalError: React.Dispatch<React.SetStateAction<string>>
  courseMessage: string
  setCourseMessage: React.Dispatch<React.SetStateAction<string>>
  showNewCourse: boolean
  setShowNewCourse: React.Dispatch<React.SetStateAction<boolean>>
  scheduleOrder: Array<{ slug: string; name: string; weekday: string }> | null
  setScheduleOrder: React.Dispatch<React.SetStateAction<Array<{ slug: string; name: string; weekday: string }> | null>>
  newCourseName: string
  setNewCourseName: React.Dispatch<React.SetStateAction<string>>
  seasonActionPending: boolean
  newCourseTemplateSlug: string
  setNewCourseTemplateSlug: React.Dispatch<React.SetStateAction<string>>
  selectedSeason: CourseSeason | null
  seasonCourses: CourseSummary[]
  selectedCourse: CourseSummary | undefined
  contentDirty: boolean
  changeMode: (nextMode: ContentMode) => void
  confirmLeaveCourse: () => boolean
  deleteSeason: (season: CourseSeason) => Promise<void>
  addHeroImage: (file?: File) => Promise<void>
  moveSlide: (index: number, direction: -1 | 1) => void
  setClassCoachSelected: (coachKey: string, selected: boolean) => void
  moveScheduleCourse: (slug: string, direction: -1 | 1) => void
  saveScheduleOrder: () => Promise<void>
  moveClassCoach: (coachKey: string, direction: -1 | 1) => void
  saveCourse: () => Promise<void>
  createNextSeason: () => Promise<void>
  createSeasonCourse: () => Promise<void>
  duplicateSeasonCourse: () => Promise<void>
  deleteSeasonCourse: () => Promise<void>
  rebuildBillingDates: () => void
  applySessionMark: (next: { period: string; sessionDates: string[] }) => void
  restoreSelectedCourse: () => void
  activateSeason: (season: CourseSeason) => Promise<void>
  updateSeasonStatus: (season: CourseSeason, status: CourseSeasonStatus) => Promise<void>
  mediaForCurrentPanel: () => PageMedia
  restorePageMedia: () => void
  saveButton: (id: string, section: string, value: unknown, label?: string) => React.ReactNode
  multiSaveButton: (id: string, entries: Array<{ section: string; value: unknown }>, label?: string) => React.ReactNode
  actionBar: (onRestore: () => void, save: React.ReactNode) => React.ReactNode
  saveCoachProfile: (profile: CoachPublicProfile) => Promise<void>
  panelHeader: (title: string, description: string, previewPath?: string) => React.ReactNode
  groupedModes: Array<{ label: string; items: Array<{ id: ContentMode; label: string; icon: typeof Save }> }>
  activeMode: { id: ContentMode; label: string; icon: typeof Save } | undefined
}) {
  return (
    <section className="grid min-w-0 max-w-full gap-5">
      <div className="admin-content-switcher rounded-lg border border-black/10 bg-white p-4">
        <div className="space-y-3">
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
            {panelHeader('首頁輪播圖片', '', '/')}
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
            {panelHeader('首頁文案', '', '/')}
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
            {panelHeader('訓練日程頁', '', '/courses')}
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
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">{panelHeader('首頁活動入口', '', '/')}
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
              {panelHeader('團隊陣容頁面介紹', '', '/team')}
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
              {panelHeader('教練照片與公開資料', '', '/team')}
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

        {mode === 'brand' ? <div className="overflow-hidden rounded-lg border border-black/10 bg-white">{panelHeader('品牌與聯絡','','/')}<div className="p-5"><ImageField label="頁尾品牌 Logo" value={brand.logoUrl} folder="brand" aspectRatio={1} aspectLabel="1:1" outputWidth={1000} onChange={(logoUrl)=>setBrand((c)=>({...c,logoUrl}))} onError={setLocalError}/><div className="mt-5 grid gap-4 md:grid-cols-2">{([['brandName','品牌名稱'],['tagline','品牌標語'],['instagramUrl','Instagram 網址'],['instagramHandle','Instagram 帳號'],['contactText','聯絡說明'],['address','服務地區']] as const).map(([key,label])=><Field key={key} label={label}><input value={brand[key]} onChange={(e)=>setBrand((c)=>({...c,[key]:e.target.value}))} className="apple-input" /></Field>)}<Field label="頁尾品牌介紹" wide><textarea rows={4} value={brand.footerDescription} onChange={(e)=>setBrand((c)=>({...c,footerDescription:e.target.value}))} className="apple-input resize-y" /></Field></div></div><div className="border-t border-black/10 p-5">{actionBar(() => setBrand(content.brand), saveButton('save-brand','brand_content',brand))}</div></div> : null}

        {mode === 'media' ? (
          <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
            {panelHeader('商店與週年', '', '/shop')}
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
            {panelHeader('關於我們', '', '/about')}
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
            {panelHeader('學員見證', '', '/testimonials')}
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
            {panelHeader('榮耀徽章', '', '/achievements')}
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
            {panelHeader('週年活動', '', '/anniversary')}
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
            {panelHeader('季度設定', '', '/courses')}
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
            {panelHeader(english ? `${displayText(selectedSeason.name)} classes` : `${selectedSeason.name}課程資料`, selectedSeason.status === 'archived' ? '封存季度僅供查閱，不再接受修改。' : '', '/courses')}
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
                  <Field label="新課程名稱"><input value={newCourseName} onChange={(event) => setNewCourseName(event.target.value)} className="apple-input" maxLength={180} placeholder="例如 2026 好運跑步訓練營 X 週一臺北夜跑班" /></Field>
                  <Field label="介紹版型"><select value={newCourseTemplateSlug} onChange={(event) => setNewCourseTemplateSlug(event.target.value)} className="apple-input">{courses.map((course) => <option key={course.slug} value={course.slug}>{course.name}</option>)}</select></Field>
                  <button type="button" onClick={createSeasonCourse} className="apple-button-primary gap-2 px-5 py-3"><Plus className="h-4 w-4" />建立課程</button>
                </div>
              ) : null}
            </div>
            <div className="border-b border-black/10 bg-white p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="font-black text-apple-gray-900">課表顯示順序</h3>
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
            <fieldset disabled={selectedSeason.status === 'archived'} className="min-w-0 p-4 disabled:opacity-70 md:p-5">
              <CourseDataEditor
                english={english}
                seasonCode={selectedSeason.code}
                draft={draft}
                setDraft={setDraft}
                capacity={draftCapacity}
                setCapacity={setDraftCapacity}
                billing={draftBilling}
                setBilling={setDraftBilling}
                classTimes={classTimeChoices}
                meetingPoints={meetingPointChoices}
                classTimePicker="wheel"
                coaches={Object.values(content.coachProfiles)}
                previewSlug={selectedCourse.slug}
                onToggleCoach={setClassCoachSelected}
                onMoveCoach={moveClassCoach}
                onRebuildDates={rebuildBillingDates}
                onSessionMark={applySessionMark}
                onRestore={() => { restoreSelectedCourse(); setLocalError(''); setCourseMessage('') }}
                onSave={saveCourse}
                saveLabel={selectedSeason.isCurrent ? '儲存並發布至課程與日程表' : (english ? 'Save season class' : '儲存這季課程')}
                message={courseMessage}
              />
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
