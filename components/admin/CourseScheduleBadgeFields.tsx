'use client'

import { useState, type ReactNode } from 'react'
import { ArrowUpRight, Clock3, MapPin } from 'lucide-react'
import { CourseScheduleBadge } from '@/components/CourseScheduleBadge'
import { courseTimetableTitlePhrases } from '@/lib/course-name'
import {
  scheduleBadgeSampleCard,
  type ScheduleBadgeSampleCourse,
  type ScheduleBadgeSampleTone,
} from '@/lib/schedule-badge-sample'
import {
  SCHEDULE_BADGE_PREVIEW_KEY,
  type ScheduleBadge,
  type ScheduleBadgePosition,
  type ScheduleBadgeStyle,
  cleanBadgeText,
  decodeScheduleBadgePreview,
  normalizeScheduleBadge,
  scheduleBadgeHref,
} from '@/lib/schedule-badge'

const positions: Array<{ value: ScheduleBadgePosition; label: string; english: string }> = [
  { value: 'top-right', label: '右上角', english: 'Top right' },
  { value: 'top-left', label: '左上角', english: 'Top left' },
  { value: 'bottom-right', label: '右下角', english: 'Bottom right' },
  { value: 'bottom-left', label: '左下角', english: 'Bottom left' },
]

const styles: Array<{ value: ScheduleBadgeStyle; label: string; english: string }> = [
  { value: 'gold', label: '黃色', english: 'Yellow' },
  { value: 'red', label: '紅色', english: 'Red' },
  { value: 'blue', label: '藍色', english: 'Blue' },
  { value: 'ink', label: '黑色', english: 'Black' },
  { value: 'green', label: '綠色', english: 'Green' },
]

const sampleToneClass: Record<ScheduleBadgeSampleTone, string> = {
  beginner: 'border-sky-200 bg-sky-50 text-sky-950',
  elite: 'border-amber-300 bg-amber-50 text-amber-950',
  advanced: 'border-emerald-200 bg-emerald-50 text-emerald-950',
}

function SampleClassTitle({ title, className }: { title: string; className: string }) {
  const phrases = courseTimetableTitlePhrases(title)
  const spaced = /\s/u.test(title)
  const nodes: ReactNode[] = []
  phrases.forEach((phrase, index) => {
    if (index > 0 && spaced) nodes.push(' ')
    nodes.push(<span key={`${index}-${phrase}`} className="course-title-phrase">{phrase}</span>)
  })
  return (
    <p className={`course-card-title justify-center text-center ${className}`} data-spaced={spaced ? 'true' : 'false'} style={{ justifyContent: 'center', textAlign: 'center' }}>
      {nodes}
    </p>
  )
}

function readStoredPreview() {
  try {
    return decodeScheduleBadgePreview(sessionStorage.getItem(SCHEDULE_BADGE_PREVIEW_KEY)) ?? {}
  } catch {
    return {}
  }
}

function writeStoredPreview(badges: Record<string, ScheduleBadge | undefined>) {
  const encoded = scheduleBadgeHref(badges).split('=')[1] ?? ''
  sessionStorage.setItem(SCHEDULE_BADGE_PREVIEW_KEY, encoded)
  return encoded
}

export function CourseScheduleBadgeFields({
  badge,
  onChange,
  previewSlug,
  extraPreviewBadges,
  english,
  sampleCourse,
}: {
  badge: ScheduleBadge | undefined
  onChange: (next: ScheduleBadge | undefined) => void
  previewSlug: string
  extraPreviewBadges?: Record<string, ScheduleBadge | undefined>
  english: boolean
  sampleCourse: ScheduleBadgeSampleCourse
}) {
  const [previewNote, setPreviewNote] = useState('')
  const type = badge?.type ?? 'none'
  const position = badge?.position ?? 'top-right'
  const style = badge?.style ?? 'gold'
  const text = badge?.text ?? ''
  const t = (zh: string, en: string) => english ? en : zh

  function update(next: { type: ScheduleBadge['type'] | 'none'; position?: ScheduleBadgePosition; style?: ScheduleBadgeStyle; text?: string }) {
    if (next.type === 'none') {
      onChange(undefined)
      return
    }
    const draft: ScheduleBadge = next.type === 'new'
      ? { type: 'new', position: next.position ?? position, style: 'gold' }
      : {
          type: 'custom',
          position: next.position ?? position,
          style: next.style ?? (style === 'gold' ? 'red' : style),
          text: next.text ?? text,
        }
    onChange(normalizeScheduleBadge(draft) ?? draft)
  }

  function openPreview() {
    const stored = { ...readStoredPreview(), ...(extraPreviewBadges ?? {}) }
    const normalized = normalizeScheduleBadge(badge)
    if (normalized) stored[previewSlug] = normalized
    else delete stored[previewSlug]
    writeStoredPreview(stored)
    const href = scheduleBadgeHref(stored)
    setPreviewNote(t('已在新分頁開啟課表預覽。這只存在這個瀏覽器，沒有寫入資料庫。', 'Opened a timetable preview in a new tab. It stays in this browser and is not saved to the database.'))
    window.open(href, '_blank', 'noopener')
  }

  function clearPreview() {
    try { sessionStorage.removeItem(SCHEDULE_BADGE_PREVIEW_KEY) } catch { /* private browsing */ }
    setPreviewNote(t('已清除這個瀏覽器裡的角標預覽。', 'Cleared the badge preview stored in this browser.'))
  }

  const sample: ScheduleBadge | undefined = type === 'none' ? undefined : (normalizeScheduleBadge(badge) ?? (type === 'new'
    ? { type: 'new', position, style: 'gold' }
    : undefined))
  const sampleCard = scheduleBadgeSampleCard(sampleCourse, english)
  const hideArrow = sample?.position === 'top-right'
  const bottomBadge = sample?.position === 'bottom-right' || sample?.position === 'bottom-left'

  return (
    <fieldset className="rounded-lg border border-black/10 bg-apple-gray-50 p-4 md:col-span-2">
      <legend className="px-1 text-sm font-black text-apple-gray-900">{t('課表角標', 'Timetable badge')}</legend>
      <p className="mt-1 text-xs leading-5 text-apple-gray-500">
        {t(
          '角標畫在課表卡片角落，不會寫進班名。班名維持一行。右上角有角標時，會藏起那個角落的小箭頭，避免疊在一起。',
          'The badge sits on a timetable card corner and is not written into the class name. Names stay on one line. A top-right badge hides the corner arrow.',
        )}
      </p>
      <p className="mt-2 text-xs font-semibold leading-5 text-amber-800">
        {t(
          '請不要為了看角標而按「儲存並發布」。預覽站與正式站共用資料庫，儲存課程仍會改到其他欄位；角標本身在預覽站不會被寫入。請用「預覽課表」。',
          'Do not press Save and publish just to see a badge. Preview and production share one database, so saving a class still changes its other fields. Badge settings are not written from a preview deployment. Use Preview timetable.',
        )}
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_180px]">
        <div className="grid gap-4">
          <div>
            <p className="mb-2 text-xs font-bold text-apple-gray-500">{t('角標類型', 'Badge type')}</p>
            <div role="radiogroup" aria-label={t('角標類型', 'Badge type')} className="flex flex-wrap gap-2">
              {([
                ['none', t('不顯示', 'None')],
                ['new', 'NEW'],
                ['custom', t('自訂文字', 'Custom text')],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={type === value}
                  onClick={() => update({ type: value })}
                  className={`min-h-11 rounded-full px-4 text-sm font-bold ${type === value ? 'bg-black text-white' : 'bg-white text-apple-gray-800 ring-1 ring-black/10'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {type === 'custom' ? (
            <label>
              <span className="mb-2 block text-xs font-bold text-apple-gray-500">{t('自訂文字（最多 6 個字）', 'Custom text (up to 6 characters)')}</span>
              <input
                value={text}
                maxLength={6}
                onChange={(event) => update({ type: 'custom', text: cleanBadgeText(event.target.value) })}
                className="apple-input"
                placeholder={t('例如 熱門', 'For example, Hot')}
              />
            </label>
          ) : null}
          {type !== 'none' ? (
            <div>
              <p className="mb-2 text-xs font-bold text-apple-gray-500">{t('位置', 'Position')}</p>
              <div role="radiogroup" aria-label={t('角標位置', 'Badge position')} className="flex flex-wrap gap-2">
                {positions.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={position === item.value}
                    onClick={() => update({ type: type === 'custom' ? 'custom' : 'new', position: item.value })}
                    className={`min-h-11 rounded-full px-4 text-sm font-bold ${position === item.value ? 'bg-black text-white' : 'bg-white text-apple-gray-800 ring-1 ring-black/10'}`}
                  >
                    {english ? item.english : item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {type === 'custom' ? (
            <div>
              <p className="mb-2 text-xs font-bold text-apple-gray-500">{t('顏色', 'Color')}</p>
              <div role="radiogroup" aria-label={t('角標顏色', 'Badge color')} className="flex flex-wrap gap-2">
                {styles.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={style === item.value}
                    onClick={() => update({ type: 'custom', style: item.value })}
                    className={`min-h-11 rounded-full px-4 text-sm font-bold ${style === item.value ? 'bg-black text-white' : 'bg-white text-apple-gray-800 ring-1 ring-black/10'}`}
                  >
                    {english ? item.english : item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {type === 'new' ? (
            <p className="text-xs leading-5 text-apple-gray-500">{t('NEW 使用固定的黃色三角圖樣與白色斜體字，不另選顏色。', 'NEW uses the fixed yellow triangle and white italic lettering. Its color is not configurable.')}</p>
          ) : null}
        </div>
        <div>
          <p className="mb-2 text-xs font-bold text-apple-gray-500">{t('位置示意', 'Placement sample')}</p>
          <div
            className={`course-event-card relative overflow-hidden rounded-lg border p-3 text-center ${sampleToneClass[sampleCard.tone]}`}
            style={bottomBadge ? { paddingBottom: 36 } : undefined}
          >
            {sample ? <CourseScheduleBadge badge={sample} size={34} /> : null}
            {hideArrow ? null : <ArrowUpRight aria-hidden="true" className="absolute right-2 top-3 h-4 w-4 opacity-45" />}
            {sampleCard.title ? <SampleClassTitle title={sampleCard.title} className="w-full px-8 text-sm font-black leading-5" /> : null}
            {sampleCard.time ? (
              <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs font-black opacity-75">
                <Clock3 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                {sampleCard.time}
              </p>
            ) : null}
            {sampleCard.place ? (
              <p className="mt-2 flex items-start justify-center gap-1 text-center text-xs font-bold leading-4 opacity-70">
                <MapPin aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 text-center">{sampleCard.place}</span>
              </p>
            ) : null}
            {sampleCard.pricing ? <p className="mt-2 text-center text-xs font-bold leading-4">{sampleCard.pricing}</p> : null}
          </div>
          <p className="mt-2 text-xs leading-5 text-apple-gray-500">{t('示意卡跟著目前正在編輯的班級，不是已選定的新班。表情符號留在班名裡。', 'The sample follows the class being edited. It is not a chosen new class. Emoji stay in the class name.')}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={openPreview} className="apple-button-primary px-4 py-2.5">{t('預覽課表（不寫入資料庫）', 'Preview timetable (does not save)')}</button>
        <button type="button" onClick={clearPreview} className="apple-button-outline px-4 py-2.5">{t('清除角標預覽', 'Clear badge preview')}</button>
      </div>
      {previewNote ? <p role="status" className="mt-3 text-sm font-bold text-emerald-800">{previewNote}</p> : null}
    </fieldset>
  )
}
