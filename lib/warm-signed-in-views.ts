import { hydrateAdminDashboard, writeAdminDashboardCache } from '@/lib/admin-dashboard-cache'
import type { AdminDashboardPayload } from '@/app/admin/AdminDashboardClient'
import { readSignedInViewSavedAt, signedInView, writeSignedInView } from '@/lib/signed-in-view-cache'

const FRESH_MS = 5 * 60 * 1000

function isFresh(userId: string, key: string) {
  const savedAt = readSignedInViewSavedAt(userId, key)
  return savedAt != null && Date.now() - savedAt < FRESH_MS
}

async function readJson(response: Response) {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown>>
}

async function warmCoachWorkspace(userId: string, headers: HeadersInit) {
  const [rosterResponse, signupsResponse, profileResponse] = await Promise.all([
    fetch('/api/coach/roster', { cache: 'no-store', headers }),
    fetch('/api/signup-leads?source=group_class', { cache: 'no-store', headers }),
    fetch('/api/coach/profile', { cache: 'no-store', headers }),
  ])
  if (!rosterResponse.ok || !signupsResponse.ok || !profileResponse.ok) return
  const roster = await readJson(rosterResponse)
  const signups = await readJson(signupsResponse)
  const profile = await readJson(profileResponse)
  const entry = {
    seasonId: '',
    roster,
    signups: Array.isArray(signups.leads) ? signups.leads : [],
    profile: profile.profile ?? null,
  }
  writeSignedInView(userId, signedInView.coachWorkspace(), entry)
  const selectedSeasonId = typeof roster.selectedSeasonId === 'string' ? roster.selectedSeasonId : ''
  if (selectedSeasonId) writeSignedInView(userId, signedInView.coachWorkspace(selectedSeasonId), { ...entry, seasonId: selectedSeasonId })
}

async function warmCoachDuty(userId: string, headers: HeadersInit) {
  const response = await fetch('/api/coach/session-duty', { cache: 'no-store', headers })
  if (!response.ok) return
  const payload = await readJson(response)
  writeSignedInView(userId, signedInView.coachDuty, {
    items: Array.isArray(payload.items) ? payload.items : [],
    viewerId: typeof payload.viewerId === 'string' ? payload.viewerId : '',
    coaches: Array.isArray(payload.coaches) ? payload.coaches : [],
    serverTime: typeof payload.serverTime === 'string' ? payload.serverTime : '',
  })
}

async function warmAdminDashboard(userId: string, headers: HeadersInit) {
  const response = await fetch('/api/admin?scope=overview', { cache: 'no-store', headers })
  if (!response.ok) return
  const payload = (await readJson(response)) as Partial<AdminDashboardPayload>
  if (!payload.admin || payload.admin.id !== userId || !payload.overview) return
  writeAdminDashboardCache(userId, hydrateAdminDashboard({ ...payload, admin: payload.admin, overview: payload.overview }))
}

export async function warmSignedInViews(token: string, userId: string, role: string | undefined) {
  if (typeof window === 'undefined' || !token || !userId) return
  if (role !== 'coach' && role !== 'admin') return
  const headers = { Authorization: `Bearer ${token}` }
  const tasks: Array<Promise<void>> = []
  if (!isFresh(userId, signedInView.coachWorkspace())) tasks.push(warmCoachWorkspace(userId, headers))
  if (!isFresh(userId, signedInView.coachDuty)) tasks.push(warmCoachDuty(userId, headers))
  if (role === 'admin' && !isFresh(userId, signedInView.adminDashboard)) tasks.push(warmAdminDashboard(userId, headers))
  await Promise.all(tasks.map((task) => task.catch(() => undefined)))
}
