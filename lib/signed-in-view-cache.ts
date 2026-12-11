import type { Session } from '@supabase/supabase-js'

const PREFIX = 'hy-view:'
const MAX_SESSION_CHARS = 1_800_000
const memory = new Map<string, { savedAt: number; value: unknown }>()

export const signedInView = {
  account: 'account',
  adminDashboard: 'admin-dashboard',
  adminDashboardOwner: 'admin-owner',
  coachDuty: 'coach-duty',
  coachWorkspace: (seasonId = '') => `coach-workspace:${seasonId || 'default'}`,
} as const

type StoredView<T> = { userId: string; savedAt: number; value: T }

function memoryKey(userId: string, key: string) {
  return `${userId}:${key}`
}

function storageKey(userId: string, key: string) {
  return `${PREFIX}${userId}:${key}`
}

function remember<T>(userId: string, key: string, savedAt: number, value: T) {
  memory.set(memoryKey(userId, key), { savedAt, value })
}

export function readSignedInView<T>(userId: string, key: string): T | null {
  const stored = readSignedInViewRecord<T>(userId, key)
  return stored ? stored.value : null
}

export function readSignedInViewSavedAt(userId: string, key: string) {
  return readSignedInViewRecord(userId, key)?.savedAt ?? null
}

function readSignedInViewRecord<T>(userId: string, key: string): StoredView<T> | null {
  if (!userId || typeof window === 'undefined') return null
  const cached = memory.get(memoryKey(userId, key))
  if (cached) return { userId, savedAt: cached.savedAt, value: cached.value as T }

  try {
    const raw = window.sessionStorage.getItem(storageKey(userId, key))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredView<T>>
    if (parsed.userId !== userId || parsed.value == null || typeof parsed.savedAt !== 'number') return null
    remember(userId, key, parsed.savedAt, parsed.value)
    return { userId, savedAt: parsed.savedAt, value: parsed.value }
  } catch {
    return null
  }
}

export function writeSignedInView<T>(userId: string, key: string, value: T) {
  if (!userId || typeof window === 'undefined') return
  const savedAt = Date.now()
  remember(userId, key, savedAt, value)
  try {
    const json = JSON.stringify({ userId, savedAt, value } satisfies StoredView<T>)
    const itemKey = storageKey(userId, key)
    if (json.length > MAX_SESSION_CHARS) {
      window.sessionStorage.removeItem(itemKey)
      return
    }
    window.sessionStorage.setItem(itemKey, json)
  } catch {
    // The tab can still reuse the in-memory copy after a client navigation.
  }
}

export function clearSignedInView(userId: string, key: string) {
  if (userId) memory.delete(memoryKey(userId, key))
  if (!userId || typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(storageKey(userId, key))
  } catch {
    // Ignore storage failures while logging out.
  }
}

export function clearSignedInViewsByPrefix(userId: string, keyPrefix: string) {
  if (!userId) return
  const prefix = memoryKey(userId, keyPrefix)
  for (const key of [...memory.keys()]) {
    if (key.startsWith(prefix)) memory.delete(key)
  }
  if (typeof window === 'undefined') return
  try {
    const storedPrefix = storageKey(userId, keyPrefix)
    const doomed: string[] = []
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index)
      if (key?.startsWith(storedPrefix)) doomed.push(key)
    }
    for (const key of doomed) window.sessionStorage.removeItem(key)
  } catch {
    // Ignore storage failures while dropping stale role data.
  }
}

export function clearAllSignedInViews() {
  memory.clear()
  if (typeof window === 'undefined') return
  try {
    const doomed: string[] = []
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index)
      if (key?.startsWith(PREFIX)) doomed.push(key)
    }
    for (const key of doomed) window.sessionStorage.removeItem(key)
  } catch {
    // Ignore storage failures while logging out.
  }
}

export function supabaseProjectRef() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl) return ''
  try {
    return new URL(supabaseUrl).hostname.split('.')[0] ?? ''
  } catch {
    return ''
  }
}

export function readStoredSupabaseSession(): Session | null {
  if (typeof window === 'undefined') return null
  const projectRef = supabaseProjectRef()
  if (!projectRef) return null
  try {
    const raw = window.localStorage.getItem(`sb-${projectRef}-auth-token`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Session> & { currentSession?: Partial<Session> }
    const session = parsed.access_token ? parsed : parsed.currentSession
    if (!session?.access_token || !session.user?.id) return null
    return session as Session
  } catch {
    return null
  }
}
