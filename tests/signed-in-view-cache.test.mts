import assert from 'node:assert/strict'
import test from 'node:test'
import type { Session } from '@supabase/supabase-js'
import {
  clearAllSignedInViews,
  clearSignedInViewsByPrefix,
  readSignedInView,
  readStoredSupabaseSession,
  signedInView,
  writeSignedInView,
} from '../lib/signed-in-view-cache.ts'

function installStorage() {
  const buckets = new Map<string, Map<string, string>>()
  const create = (name: 'localStorage' | 'sessionStorage') => {
    const store = new Map<string, string>()
    buckets.set(name, store)
    return {
      get length() { return store.size },
      key(index: number) { return [...store.keys()][index] ?? null },
      getItem(key: string) { return store.has(key) ? store.get(key)! : null },
      setItem(key: string, value: string) { store.set(key, value) },
      removeItem(key: string) { store.delete(key) },
      clear() { store.clear() },
    }
  }
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true })
  Object.defineProperty(globalThis, 'localStorage', { value: create('localStorage'), configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', { value: create('sessionStorage'), configurable: true })
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exampleproject.supabase.co'
  clearAllSignedInViews()
  return buckets
}

test('signed-in views stay with that user and survive a memory reset from session storage', () => {
  installStorage()
  writeSignedInView('admin-user', signedInView.account, { user: { id: 'admin-user', role: 'admin' } })
  writeSignedInView('admin-user', signedInView.adminDashboard, { admin: { id: 'admin-user' } })
  writeSignedInView('student-user', signedInView.account, { user: { id: 'student-user', role: 'student' } })

  assert.equal(readSignedInView<{ user: { role: string } }>('student-user', signedInView.adminDashboard), null)
  assert.equal(readSignedInView<{ admin: { id: string } }>('admin-user', signedInView.adminDashboard)?.admin.id, 'admin-user')
  assert.equal(readSignedInView<{ user: { role: string } }>('student-user', signedInView.account)?.user.role, 'student')

  const raw = globalThis.sessionStorage.getItem('hy-view:admin-user:account')
  assert.equal(raw?.includes('student-user'), false)
  clearAllSignedInViews()
  globalThis.sessionStorage.setItem('hy-view:admin-user:account', raw!)
  assert.equal(readSignedInView<{ user: { id: string } }>('admin-user', signedInView.account)?.user.id, 'admin-user')
  assert.equal(readSignedInView('other-user', signedInView.account), null)
})

test('clearing one role removes its pages without removing the account snapshot', () => {
  installStorage()
  writeSignedInView('coach-user', signedInView.account, { user: { id: 'coach-user' } })
  writeSignedInView('coach-user', signedInView.coachWorkspace('season-a'), { roster: { selectedSeasonId: 'season-a' } })
  writeSignedInView('coach-user', signedInView.coachDuty, { items: [] })

  clearSignedInViewsByPrefix('coach-user', 'coach-workspace:')
  clearAllSignedInViews()
  writeSignedInView('coach-user', signedInView.account, { keep: true })
  writeSignedInView('coach-user', signedInView.coachWorkspace(), { roster: true })
  writeSignedInView('coach-user', signedInView.coachDuty, { items: [1] })
  clearSignedInViewsByPrefix('coach-user', 'coach-workspace:')
  assert.deepEqual(readSignedInView('coach-user', signedInView.account), { keep: true })
  assert.equal(readSignedInView('coach-user', signedInView.coachWorkspace()), null)
  assert.deepEqual(readSignedInView('coach-user', signedInView.coachDuty), { items: [1] })
})

test('stored session is read only for the configured project and matching user', () => {
  const buckets = installStorage()
  assert.equal(readStoredSupabaseSession(), null)
  const session = {
    access_token: 'token',
    refresh_token: 'refresh',
    expires_in: 3600,
    expires_at: 1_900_000_000,
    token_type: 'bearer',
    user: { id: 'admin-user' },
  } as Session
  buckets.get('localStorage')!.set('sb-exampleproject-auth-token', JSON.stringify(session))
  assert.equal(readStoredSupabaseSession()?.user.id, 'admin-user')
  buckets.get('localStorage')!.set('sb-exampleproject-auth-token', JSON.stringify({ currentSession: session }))
  assert.equal(readStoredSupabaseSession()?.access_token, 'token')
  buckets.get('localStorage')!.set('sb-other-auth-token', JSON.stringify(session))
  buckets.get('localStorage')!.delete('sb-exampleproject-auth-token')
  assert.equal(readStoredSupabaseSession(), null)
})
