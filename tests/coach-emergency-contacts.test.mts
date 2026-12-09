import assert from 'node:assert/strict'
import test from 'node:test'
import { coachEmergencyContact, emergencyContactTable } from '../lib/coach-emergency-contacts.ts'
import { rosterCsv } from '../lib/enrollment-export.ts'

test('contact projection excludes registration and financial data', () => {
  const contact = coachEmergencyContact({ id: '1', name: '學員', phone: '0912345678', email: 'test@example.com', status: 'approved', notes: 'private', payload: { emergencyContactName: '家人', emergencyContactPhone: '031234567', lineId: '=unsafe', pricing: { amount: 6000 }, injuryHistory: 'private' } })
  assert.deepEqual(Object.keys(contact), ['id', 'name', 'course_name', 'season_name', 'registered_on', 'phone', 'email', 'emergency_contact_name', 'emergency_contact_phone', 'line_id', 'record_state'])
  assert.equal(contact.emergency_contact_name, '家人')
  assert.equal(contact.record_state, 'active')
  assert.deepEqual(coachEmergencyContact(contact), contact)
  const table = emergencyContactTable([contact])
  assert.equal(table.headers.length, 9)
  assert.equal(table.rows[0].length, 9)
  const csv = rosterCsv(table.headers, table.rows)
  assert.ok(csv.includes("'0912345678"))
  assert.ok(csv.includes("'=unsafe"))
  assert.ok(!csv.includes('private'))
  assert.ok(!csv.includes('6000'))
})

test('missing contact fields stay empty and English export has stable columns', () => {
  const contact = coachEmergencyContact({ id: '2', name: ' 測試 ', payload: null })
  assert.equal(contact.name, '測試')
  assert.equal(contact.line_id, '')
  assert.equal(contact.emergency_contact_phone, '')
  assert.deepEqual(emergencyContactTable([contact], true).headers, ['Student name', 'Class', 'Season', 'Registered on', 'Student phone', 'Student email', 'Emergency contact name', 'Emergency contact phone', 'LINE ID'])
})

test('repeat registrations keep class, season and date instead of being merged', () => {
  const rows = [
    { id: 'q4', name: '範例學員', phone: '0912000001', preferred_course: '2026Q4週三新竹早鳥班', season_name: '2026 第四季', created_at: '2026-10-02T00:00:00Z', registration_status: 'active' },
    { id: 'q3', name: '範例學員', phone: '0912000009', preferred_course: '2026Q3週三新竹早鳥班', season_name: '2026 第三季', created_at: '2026-06-18T00:00:00Z', registration_status: 'active' },
  ].map(row => coachEmergencyContact(row))
  assert.equal(rows[0].name, rows[1].name)
  assert.notEqual(rows[0].course_name, rows[1].course_name)
  assert.notEqual(rows[0].season_name, rows[1].season_name)
  assert.deepEqual(rows.map(row => row.registered_on), ['2026-10-02', '2026-06-18'])
  assert.equal(coachEmergencyContact({ ...rows[0], registration_status: 'duplicate' }).record_state, 'active')
  assert.equal(coachEmergencyContact({ id: 'dup', registration_status: 'duplicate' }).record_state, 'duplicate')
})
