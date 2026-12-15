export const scheduleBadgePositions = ['top-right', 'top-left', 'bottom-right', 'bottom-left'] as const
export const scheduleBadgeStyles = ['gold', 'red', 'blue', 'ink', 'green'] as const

export type ScheduleBadgePosition = (typeof scheduleBadgePositions)[number]
export type ScheduleBadgeStyle = (typeof scheduleBadgeStyles)[number]

export type ScheduleBadge = {
  type: 'new' | 'custom'
  position: ScheduleBadgePosition
  style: ScheduleBadgeStyle
  text?: string
}

export const scheduleBadgeFills: Record<ScheduleBadgeStyle, string> = {
  gold: '#F4C243',
  red: '#E24B4B',
  blue: '#2F6FED',
  ink: '#1C1C1E',
  green: '#1F8A4C',
}

export const scheduleBadgePreviewNotice = '這些角標只為展示位置與樣式，尚未寫入課程資料，也不是已選定的新班。'
export const SCHEDULE_BADGE_PREVIEW_KEY = 'nurture-schedule-badge-preview'
export const SCHEDULE_BADGE_PREVIEW_PARAM = 'badgePreview'

const positionSet = new Set<string>(scheduleBadgePositions)
const styleSet = new Set<string>(scheduleBadgeStyles)

export function normalizeScheduleBadge(value: unknown): ScheduleBadge | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const source = value as Record<string, unknown>
  if (source.type !== 'new' && source.type !== 'custom') return undefined
  const position = positionSet.has(String(source.position)) ? source.position as ScheduleBadgePosition : 'top-right'
  const style = styleSet.has(String(source.style)) ? source.style as ScheduleBadgeStyle : 'gold'
  if (source.type === 'new') return { type: 'new', position, style: 'gold' }
  const text = cleanBadgeText(source.text)
  if (!text) return undefined
  return { type: 'custom', position, style, text }
}

export function cleanBadgeText(value: unknown) {
  if (typeof value !== 'string') return ''
  return Array.from(value.replace(/\s+/gu, ' ').trim()).slice(0, 6).join('')
}

/** Preview deployments share the production database. Only production may change a stored badge. */
export function scheduleBadgeWrittenToDatabase(
  incoming: ScheduleBadge | undefined,
  stored: ScheduleBadge | undefined,
  vercelEnv: string | undefined,
) {
  if (vercelEnv === 'production') return incoming
  return stored
}

export function encodeScheduleBadgePreview(badges: Record<string, ScheduleBadge | undefined>) {
  const clean: Record<string, ScheduleBadge> = {}
  for (const [slug, badge] of Object.entries(badges)) {
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) continue
    const normalized = normalizeScheduleBadge(badge)
    if (normalized) clean[slug] = normalized
  }
  const json = JSON.stringify(clean)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

export function decodeScheduleBadgePreview(encoded: string | null | undefined): Record<string, ScheduleBadge> | null {
  if (!encoded || encoded.length > 4000) return null
  try {
    const padded = encoded.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (encoded.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const clean: Record<string, ScheduleBadge> = {}
    for (const [slug, badge] of Object.entries(parsed).slice(0, 40)) {
      if (!/^[a-z0-9-]{1,120}$/.test(slug)) continue
      const normalized = normalizeScheduleBadge(badge)
      if (normalized) clean[slug] = normalized
    }
    return clean
  } catch {
    return null
  }
}

export function scheduleBadgeHref(badges: Record<string, ScheduleBadge | undefined>) {
  return `/courses?${SCHEDULE_BADGE_PREVIEW_PARAM}=${encodeScheduleBadgePreview(badges)}`
}
