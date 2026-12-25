'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { defaultSiteContent, type CourseOverride, type SiteContent } from '@/lib/site-content'
import { applyCourseOverrides, type ManagedCourse } from '@/lib/managed-courses'
import {
  SITE_CONTENT_UPDATED_EVENT,
  SITE_CONTENT_UPDATED_STORAGE_KEY,
  type SiteContentUpdatedDetail,
} from '@/lib/site-content-sync'
import { useLanguage } from '@/app/language-context'
import { localizeWebsiteValue } from '@/lib/english-website'
import { toSimplifiedWebsiteText } from '@/lib/traditional-chinese'
import { createInflightRequest } from '@/lib/inflight-request'

type LateJoinSeasonSummary = { id: string; code: string; name: string }

type PublicSitePayload = {
  content?: SiteContent
  source?: string
  currentSeason?: LateJoinSeasonSummary | null
  lateJoinSeason?: LateJoinSeasonSummary | null
  lateJoinCourseOverrides?: Record<string, CourseOverride>
}

type SiteContentContextValue = SiteContent & {
  courses: ManagedCourse[]
  sourceCourses: ManagedCourse[]
  lateJoinCourses: ManagedCourse[]
  sourceLateJoinCourses: ManagedCourse[]
  currentSeason: LateJoinSeasonSummary | null
  lateJoinSeason: LateJoinSeasonSummary | null
  sourceActivities: SiteContent['activities']
  isLoading: boolean
  hasSyncedContent: boolean
}

const SiteContentContext = createContext<SiteContentContextValue | null>(null)

export function SiteContentProvider({
  children,
  initialContent = null,
  initialCurrentSeason = null,
  initialLateJoinSeason = null,
  initialLateJoinCourseOverrides = {},
}: {
  children: React.ReactNode
  initialContent?: SiteContent | null
  initialCurrentSeason?: LateJoinSeasonSummary | null
  initialLateJoinSeason?: LateJoinSeasonSummary | null
  initialLateJoinCourseOverrides?: Record<string, CourseOverride>
}) {
  const pathname = usePathname()
  const { language } = useLanguage()
  const [content, setContent] = useState<SiteContent>(initialContent ?? defaultSiteContent)
  const [currentSeason, setCurrentSeason] = useState<LateJoinSeasonSummary | null>(initialCurrentSeason)
  const [lateJoinSeason, setLateJoinSeason] = useState<LateJoinSeasonSummary | null>(initialLateJoinSeason)
  const [lateJoinCourseOverrides, setLateJoinCourseOverrides] = useState<Record<string, CourseOverride>>(initialLateJoinCourseOverrides)
  const [isLoading, setIsLoading] = useState(!initialContent)
  const [hasSyncedContent, setHasSyncedContent] = useState(Boolean(initialContent))
  const requestIdRef = useRef(0)
  const previousPathnameRef = useRef(pathname)
  const [contentRequest] = useState(() => createInflightRequest(async () => {
    const response = await fetch('/api/site-content', { cache: 'no-store' })
    if (!response.ok) throw new Error('網站內容暫時無法更新。')
    return await response.json() as PublicSitePayload
  }))

  const loadContent = useCallback(async (showLoading = false, force = false) => {
    const requestId = ++requestIdRef.current
    if (showLoading) setIsLoading(true)

    try {
      const payload = await contentRequest.load(force)
      if (requestId === requestIdRef.current && payload.content && payload.source === 'database') {
        setContent(payload.content)
        setCurrentSeason(payload.currentSeason ?? null)
        setLateJoinSeason(payload.lateJoinSeason ?? null)
        setLateJoinCourseOverrides(payload.lateJoinCourseOverrides ?? {})
        setHasSyncedContent(payload.source === 'database')
      }
    } catch (error) {
      console.error('Load site content failed:', error)
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false)
    }
  }, [contentRequest])

  useEffect(() => {
    if (!initialContent) void loadContent(true)
  }, [loadContent, initialContent])

  useEffect(() => {
    if (previousPathnameRef.current === pathname) return
    previousPathnameRef.current = pathname
    void loadContent()
  }, [loadContent, pathname])

  useEffect(() => {
    function handleContentUpdate(event: Event) {
      const detail = (event as CustomEvent<SiteContentUpdatedDetail>).detail
      if (detail?.content) {
        contentRequest.invalidate()
        requestIdRef.current += 1
        setContent(detail.content)
        setHasSyncedContent(true)
        setIsLoading(false)
        void loadContent(false, true)
        return
      }
      void loadContent(false, true)
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === SITE_CONTENT_UPDATED_STORAGE_KEY) void loadContent(false, true)
    }

    window.addEventListener(SITE_CONTENT_UPDATED_EVENT, handleContentUpdate)
    window.addEventListener('storage', handleStorage)
    function refreshVisibleContent() {
      if (document.visibilityState === 'visible') void loadContent()
    }
    function refreshRestoredPage(event: PageTransitionEvent) {
      // Initial content is already in the server response. Refresh only a bfcache restore.
      if (event.persisted) refreshVisibleContent()
    }
    window.addEventListener('online', refreshVisibleContent)
    window.addEventListener('pageshow', refreshRestoredPage)
    document.addEventListener('visibilitychange', refreshVisibleContent)
    return () => {
      window.removeEventListener(SITE_CONTENT_UPDATED_EVENT, handleContentUpdate)
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('online', refreshVisibleContent)
      window.removeEventListener('pageshow', refreshRestoredPage)
      document.removeEventListener('visibilitychange', refreshVisibleContent)
    }
  }, [loadContent, contentRequest])

  const value = useMemo(() => {
    const localize = <T,>(value: T): T => {
      if (pathname.startsWith('/admin') || language === 'zh-TW') return value
      if (language === 'en') return localizeWebsiteValue(value, language)
      if (typeof value === 'string') return toSimplifiedWebsiteText(value) as T
      if (Array.isArray(value)) return value.map((item) => localize(item)) as T
      if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item)])) as T
      }
      return value
    }
    const localizedContent = localize(content)
    // Resolve defaults, eligibility and ordering before translating display copy.
    const sourceCourses = applyCourseOverrides(content.courseOverrides, {
      coachProfiles: content.coachProfiles,
      onlyConfigured: hasSyncedContent,
    })
    const sourceLateJoinCourses = applyCourseOverrides(lateJoinCourseOverrides, {
      coachProfiles: content.coachProfiles,
      onlyConfigured: true,
    }).map((course) => ({
      ...course,
      lateJoin: true,
      seasonCode: lateJoinSeason?.code,
      seasonId: lateJoinSeason?.id,
    }))
    return {
      ...localizedContent,
      // Filters and grouping use the original values, independent of display language.
      sourceCourses,
      sourceLateJoinCourses,
      currentSeason,
      lateJoinSeason,
      sourceActivities: content.activities,
      courses: localize(sourceCourses),
      lateJoinCourses: localize(sourceLateJoinCourses),
      isLoading,
      hasSyncedContent,
    }
  }, [content, currentSeason, hasSyncedContent, isLoading, language, lateJoinCourseOverrides, lateJoinSeason, pathname])

  const allowUnsyncedPreview = pathname.startsWith('/preview/course-data') || pathname.startsWith('/preview/registration-channel') || pathname.startsWith('/preview/admin-channel-overview') || pathname.startsWith('/preview/admin-channel-new-students') || (process.env.NODE_ENV === 'development' && pathname.startsWith('/preview/'))
  return <SiteContentContext.Provider value={value}>{hasSyncedContent || pathname.startsWith('/admin') || allowUnsyncedPreview ? children : (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      <h1 className="text-xl font-bold">{isLoading ? '正在載入網站內容…' : '網站內容暫時無法載入'}</h1>
      <p>請確認網路連線後重試，我們不會以舊版資料取代目前內容。</p>
      <button type="button" className="apple-button-primary" disabled={isLoading} onClick={() => void loadContent(true)}>重新載入</button>
    </div>
  )}</SiteContentContext.Provider>
}

export function useSiteContent() {
  const context = useContext(SiteContentContext)
  if (!context) throw new Error('useSiteContent must be used within SiteContentProvider')
  return context
}
