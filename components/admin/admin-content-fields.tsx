'use client'

import { useLanguage } from '@/app/language-context'
import { toEnglishWebsiteText } from '@/lib/english-website'
import Image from 'next/image'
import { useState } from 'react'
import { Film, ImageIcon, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { isLegacyCourseTargetAudience } from '@/lib/managed-courses'
import type { CourseOverride } from '@/lib/site-content'
import { getYouTubeEmbedUrl } from '@/lib/youtube'
import CroppableImageInput from '@/components/admin/CroppableImageInput'

export type CourseSummary = {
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

export async function uploadSiteImage(file: File, folder: 'hero' | 'brand' | 'pages' | 'coaches') {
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

export async function uploadSiteVideo(file: File) {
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

export function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? 'md:col-span-2' : ''}><span className="mb-2 block text-xs font-bold text-apple-gray-500">{label}</span>{children}</label>
}

export function ImageField({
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

export function VideoField({ label, value, onChange, onError }: { label: string; value: string; onChange: (url: string) => void; onError: (message: string) => void }) {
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

export function courseDraft(course: CourseSummary, override?: CourseOverride): CourseOverride {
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
