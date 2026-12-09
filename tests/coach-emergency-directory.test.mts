import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'

const require = createRequire(import.meta.url)
const ts = require('typescript')
function load(path: string, modules: Record<string, unknown>) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, require: (name: string) => { if (!(name in modules)) throw Error(name); return modules[name] },
  })
  return exports
}

const contacts = load('../lib/coach-emergency-contacts.ts') as typeof import('../lib/coach-emergency-contacts')

test('coach directory uses assigned enrollments and admin directory pages every season', async () => {
  const seasons = [{ id: 'q4', name: '2026 第四季', code: '2026-Q4' }, { id: 'q3', name: '2026 第三季', code: '2026-Q3' }]
  const leads = Array.from({ length: 301 }, (_, index) => ({
    id: `lead-${index}`, source: 'course_payment', name: index === 0 ? '範例學員' : `學員 ${index}`, phone: '0900000000',
    preferred_course: index % 2 ? '2026Q4週三新竹早鳥班' : '2026Q3週三新竹早鳥班', season_id: index % 2 ? 'q4' : 'q3',
    created_at: '2026-10-02T00:00:00.000Z', registration_status: 'active', payload: { emergencyContactName: '範例聯絡人', emergencyContactPhone: '0911000000' },
  }))
  const calls: string[] = []
  let coachReads = 0
  const supabaseAdmin = { from(table: string) {
    calls.push(table)
    const query = {
      select() { return query },
      eq() { return query },
      in() { return query },
      order() { return query },
      async range(from: number, to: number) { return { data: leads.slice(from, to + 1), error: null } },
      then(resolve: (value: unknown) => unknown) { return Promise.resolve({ data: table === 'course_seasons' ? seasons : [], error: null }).then(resolve) },
    }
    return query
  } }
  const directory = load('../lib/coach-emergency-directory.ts', {
    'server-only': {},
    '@/lib/supabase-server': { supabaseAdmin },
    '@/lib/coach-emergency-contacts': contacts,
    '@/lib/coach-enrollments-server': { getCoachVisibleEnrollments: async () => { coachReads++; return [leads[0]] } },
  }) as typeof import('../lib/coach-emergency-directory')
  const coach = await directory.loadEmergencyDirectory({ isAdmin: false, coachId: 'coach-a', source: 'course_payment' })
  assert.equal(coachReads, 1)
  assert.equal(coach.length, 1)
  assert.equal(coach[0].course_name, '2026Q3週三新竹早鳥班')
  assert.equal(coach[0].season_name, '2026 第三季')
  assert.equal(coach[0].emergency_contact_name, '範例聯絡人')
  assert.ok(!JSON.stringify(coach).includes('學員 1'))
  const admin = await directory.loadEmergencyDirectory({ isAdmin: true, coachId: 'admin-a', source: 'course_payment' })
  assert.equal(admin.length, 301)
  assert.equal(coachReads, 1)
  assert.ok(admin.some(row => row.season_name === '2026 第三季' && row.course_name === '2026Q3週三新竹早鳥班'))
  assert.ok(calls.includes('course_seasons'))
})

test('signup and roster routes resolve super admin with the existing admin check', () => {
  const signups = readFileSync(new URL('../app/api/signup-leads/route.ts', import.meta.url), 'utf8')
  const roster = readFileSync(new URL('../app/api/coach/roster/route.ts', import.meta.url), 'utf8')
  const students = readFileSync(new URL('../app/coach/students/CoachStudentsClient.tsx', import.meta.url), 'utf8')
  const signupsPage = readFileSync(new URL('../app/coach/signups/CoachSignupsClient.tsx', import.meta.url), 'utf8')
  assert.match(signups, /getAdminProfile\(user\)/)
  assert.match(signups, /loadEmergencyDirectory/)
  assert.match(roster, /getAdminProfile\(user\)/)
  assert.match(roster, /includeAllClasses: isAdmin/)
  assert.doesNotMatch(students, /其他班級/)
  assert.doesNotMatch(signupsPage, /sm:py-10/)
  assert.match(signupsPage, /pt-24/)
  assert.match(signupsPage, /season_name/)
})
