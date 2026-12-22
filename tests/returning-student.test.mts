import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { calculateCourseRegistrationQuote, type CourseBillingConfig } from '../lib/course-pricing.ts'
import { matchReturningStudent } from '../lib/returning-student-match.ts'

const currentSeasonId = 'season-2027-q1'
const archivedSeasonId = 'season-2026-q3'
const completedSeasonId = 'season-2026-q4'

const billingConfig: CourseBillingConfig = {
  scheduleReady: true,
  sessionDates: ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'],
  returningFullPrice: 5400,
  newFullPrice: 6000,
  returningLateRate: 450,
  referredLateRate: 450,
  standardLateRate: 500,
  regularUntilSessionNumber: 1,
  priceLockHours: 24,
}

test('舊生名單郵箱會被認定為舊生', () => {
  assert.equal(matchReturningStudent({
    email: 'Returning.Student@Example.Invalid',
    currentSeasonId,
    legacyEmails: ['returning.student@example.invalid'],
    priorEnrollments: [],
  }), true)
})

test('只出現在已封存季度的已入帳郵箱仍是舊生', () => {
  assert.equal(matchReturningStudent({
    email: 'archived.only@example.invalid',
    currentSeasonId,
    legacyEmails: [],
    priorEnrollments: [{
      email: 'archived.only@example.invalid',
      seasonId: archivedSeasonId,
      status: 'approved',
      seasonStatus: 'archived',
    }],
  }), true)
})

test('上一季已入帳但不在舊生名單的郵箱是舊生', () => {
  assert.equal(matchReturningStudent({
    email: 'q4.student@example.invalid',
    currentSeasonId,
    legacyEmails: [],
    priorEnrollments: [{
      email: 'q4.student@example.invalid',
      seasonId: completedSeasonId,
      status: 'approved',
      seasonStatus: 'completed',
    }],
  }), true)
})

test('本季報名、未入帳或不同郵箱不會被當成舊生', () => {
  assert.equal(matchReturningStudent({
    email: 'new.student@example.invalid',
    currentSeasonId,
    legacyEmails: ['someone.else@example.invalid'],
    priorEnrollments: [
      { email: 'new.student@example.invalid', seasonId: currentSeasonId, status: 'approved', seasonStatus: 'enrolling' },
      { email: 'new.student@example.invalid', seasonId: completedSeasonId, status: 'pending_review', seasonStatus: 'completed' },
      { email: 'other.person@example.invalid', seasonId: archivedSeasonId, status: 'approved', seasonStatus: 'archived' },
    ],
  }), false)
})

test('不能僅憑同名把不同郵箱合併成舊生', () => {
  assert.equal(matchReturningStudent({
    email: 'new.email@example.invalid',
    currentSeasonId,
    legacyEmails: ['old.email@example.invalid'],
    priorEnrollments: [{
      email: 'old.email@example.invalid',
      seasonId: archivedSeasonId,
      status: 'approved',
      seasonStatus: 'archived',
    }],
  }), false)
})

test('舊生報名直接使用該班舊生價，新生推薦優惠維持新生身分', () => {
  const returningQuote = calculateCourseRegistrationQuote({
    config: billingConfig,
    isReturning: true,
    referrerProvided: false,
    referrerVerified: false,
    now: new Date('2026-12-22T04:00:00.000Z'),
  })
  const newQuote = calculateCourseRegistrationQuote({
    config: billingConfig,
    isReturning: false,
    referrerProvided: false,
    referrerVerified: false,
    now: new Date('2026-12-22T04:00:00.000Z'),
  })
  const referredQuote = calculateCourseRegistrationQuote({
    config: billingConfig,
    isReturning: false,
    referrerProvided: true,
    referrerVerified: true,
    now: new Date('2026-12-22T04:00:00.000Z'),
  })

  assert.equal(returningQuote.studentType, 'returning')
  assert.equal(returningQuote.amount, 5400)
  assert.equal(newQuote.studentType, 'new')
  assert.equal(newQuote.amount, 6000)
  assert.equal(referredQuote.studentType, 'new')
  assert.equal(referredQuote.amount, 5400)
  assert.equal(referredQuote.referrerStatus, 'verified')
})

test('報名接口改用含封存季度的舊生判斷，且沒有排除 archived', () => {
  const route = readFileSync(new URL('../app/api/course-enrollments/route.ts', import.meta.url), 'utf8')
  const lookup = readFileSync(new URL('../lib/returning-student.ts', import.meta.url), 'utf8')
  const matcher = readFileSync(new URL('../lib/returning-student-match.ts', import.meta.url), 'utf8')

  assert.match(route, /getReturningStudent\(email, currentSeason\.id\)/)
  assert.match(route, /resolveEnrollmentCourse/)
  assert.doesNotMatch(route, /getLegacyStudent/)
  assert.match(lookup, /legacy_students/)
  assert.match(lookup, /signup_leads/)
  assert.match(lookup, /\.eq\('status', 'approved'\)/)
  assert.match(lookup, /\.neq\('season_id', currentSeasonId\)/)
  assert.doesNotMatch(lookup, /status',\s*'archived'|neq\('status', 'archived'\)|seasonStatus !== 'archived'|status === 'archived'/)
  assert.match(matcher, /enrollment.seasonId !== options.currentSeasonId/)
  assert.doesNotMatch(matcher, /seasonStatus !== 'archived'|status === 'archived'/)
})
