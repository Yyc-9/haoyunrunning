import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) {
      return next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context)
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[a-z]+$/i.test(specifier)) {
      return next(`${specifier}.ts`, context)
    }
    return next(specifier, context)
  },
})

const { calculateCourseRegistrationQuote } = await import('../lib/course-pricing.ts')
const {
  RETURNING_STUDENT_REFERRAL_REMINDER,
  referrerEmailFromChannel,
  registrationChannelCoachOptions,
  registrationChannelOptions,
  parseNewStudentRegistrationChannel,
  registrationChannelFromStored,
  isMissingRegistrationChannelColumn,
  validateNewStudentRegistrationChannel,
} = await import('../lib/registration-channel.ts')
const {
  enrollmentStudentTypeFromStored,
  studentTypeFromAdminOrder,
  summarizeNewStudentRegistrationChannels,
  summarizeRegistrationChannels,
} = await import('../lib/registration-channel-stats.ts')
const {
  previewNewStudentChannelSeasonRecords,
  previewNewStudentChannelSeasonSummary,
  previewNewStudentChannelStats,
} = await import('../lib/registration-channel-preview-sample.ts')

const coaches = registrationChannelCoachOptions([
  { coachKey: 'chenShengQi', displayName: '總教練 陳盛琦', published: true },
  { coachKey: 'hidden', displayName: '隱藏教練', published: false },
])

test('新生報名渠道只在舊生推薦時帶出既有推薦人信箱', () => {
  assert.equal(referrerEmailFromChannel({ channel: 'instagram', referrerEmail: 'old@example.com' }), '')
  assert.equal(referrerEmailFromChannel({ channel: 'returning_student_referral', referrerEmail: ' Old@Example.com ' }), 'old@example.com')
})

test('教練推薦需選擇公開名單中的教練，舊生推薦需填信箱', () => {
  assert.throws(() => validateNewStudentRegistrationChannel({ channel: '', coachKey: '', coachName: '', referrerEmail: '' }, coaches), /報名渠道/)
  assert.throws(() => validateNewStudentRegistrationChannel({ channel: 'coach_referral', coachKey: '', coachName: '', referrerEmail: '' }, coaches), /推薦教練/)
  assert.throws(() => validateNewStudentRegistrationChannel({ channel: 'returning_student_referral', coachKey: '', coachName: '', referrerEmail: '' }, coaches), /舊生的電子郵件/)
  validateNewStudentRegistrationChannel({ channel: 'coach_referral', coachKey: 'chenShengQi', coachName: '總教練 陳盛琦', referrerEmail: '' }, coaches)
  validateNewStudentRegistrationChannel({ channel: 'returning_student_referral', coachKey: '', coachName: '', referrerEmail: 'returning.preview@example.com' }, coaches)
  assert.deepEqual(coaches.map((coach) => coach.coachKey), ['chenShengQi'])
})

test('舊生推薦優惠規則維持整季舊生價與新生身分', () => {
  const config = {
    scheduleReady: true,
    sessionDates: ['2026-07-06', '2026-07-13', '2026-07-20', '2026-07-27'],
    returningFullPrice: 1800,
    newFullPrice: 2000,
    returningLateRate: 450,
    referredLateRate: 450,
    standardLateRate: 500,
    regularUntilSessionNumber: 1,
    priceLockHours: 24,
  }
  const quote = calculateCourseRegistrationQuote({
    config,
    isReturning: false,
    referrerProvided: true,
    referrerVerified: true,
    now: new Date('2026-07-01T04:00:00.000Z'),
  })
  assert.equal(quote.amount, 1800)
  assert.equal(quote.studentType, 'new')
  assert.equal(quote.referrerStatus, 'verified')
  assert.match(RETURNING_STUDENT_REFERRAL_REMINDER, /整季新生適用該班舊生價/)
  assert.match(RETURNING_STUDENT_REFERRAL_REMINDER, /插班採用推薦費率/)
  assert.doesNotMatch(RETURNING_STUDENT_REFERRAL_REMINDER, /NT\$/)
})

test('渠道統計把未填寫舊報名分開計算，轉化率用已確認入帳比例', () => {
  const stats = summarizeRegistrationChannels([
    { channel: 'instagram', status: 'approved' },
    { channel: 'instagram', status: 'pending_review' },
    { channel: 'returning_student_referral', status: 'approved' },
    { channel: null, status: 'approved' },
    { channel: '', status: 'pending_transfer' },
    { status: 'rejected' },
  ])
  const instagram = stats.rows.find((row) => row.channel === 'instagram')
  const unfilled = stats.rows.find((row) => row.channel === 'unfilled')
  assert.equal(stats.totalRegistrations, 6)
  assert.equal(instagram?.registrationCount, 2)
  assert.equal(instagram?.approvedCount, 1)
  assert.equal(instagram?.conversionRate, 0.5)
  assert.equal(unfilled?.registrationCount, 3)
  assert.equal(unfilled?.label, '未填寫')
  assert.equal(unfilled?.approvedCount, 1)
  assert.equal(registrationChannelOptions.find((option) => option.id === 'returning_student_referral')?.label, '舊生推薦（優惠）')
  assert.equal(stats.rows.find((row) => row.channel === 'returning_student_referral')?.label, '舊生推薦（優惠）')
})

test('報名紀錄以 registration_identity 或 payload.studentType 區分新生與舊生', () => {
  assert.equal(enrollmentStudentTypeFromStored({ registration_identity: 'new' }), 'new')
  assert.equal(enrollmentStudentTypeFromStored({ registration_identity: 'returning' }), 'returning')
  assert.equal(enrollmentStudentTypeFromStored({ payload: { studentType: 'returning' } }), 'returning')
  assert.equal(enrollmentStudentTypeFromStored({ studentType: 'new', payload: { studentType: 'returning' } }), 'new')
  assert.equal(enrollmentStudentTypeFromStored({ payload: {} }), null)
})

test('轉化率只統計新生，舊生不進入總數、佔比、轉化率或未填寫', () => {
  const stats = summarizeNewStudentRegistrationChannels([
    { studentType: 'new', channel: 'instagram', status: 'approved' },
    { studentType: 'new', channel: 'instagram', status: 'pending_review' },
    { studentType: 'new', channel: 'returning_student_referral', status: 'approved' },
    { studentType: 'new', channel: null, status: 'approved' },
    { registration_identity: 'returning', channel: null, status: 'approved' },
    { payload: { studentType: 'returning' }, channel: null, status: 'pending_transfer' },
    { studentType: 'returning', channel: 'instagram', status: 'approved' },
  ])
  const instagram = stats.rows.find((row) => row.channel === 'instagram')
  const referral = stats.rows.find((row) => row.channel === 'returning_student_referral')
  const unfilled = stats.rows.find((row) => row.channel === 'unfilled')
  assert.equal(stats.totalRegistrations, 4)
  assert.equal(instagram?.registrationCount, 2)
  assert.equal(instagram?.approvedCount, 1)
  assert.equal(instagram?.share, 0.5)
  assert.equal(instagram?.conversionRate, 0.5)
  assert.equal(referral?.registrationCount, 1)
  assert.equal(unfilled?.registrationCount, 1)
  assert.equal(unfilled?.share, 0.25)
})

test('預覽示例同時有新生與舊生，面板總數只等於新生筆數', () => {
  assert.equal(previewNewStudentChannelSeasonSummary.total, 20)
  assert.equal(previewNewStudentChannelSeasonSummary.newCount, 12)
  assert.equal(previewNewStudentChannelSeasonSummary.returningCount, 8)
  assert.equal(previewNewStudentChannelStats.totalRegistrations, 12)
  assert.equal(previewNewStudentChannelStats.rows.find((row) => row.channel === 'unfilled')?.registrationCount, 0)
  assert.equal(previewNewStudentChannelSeasonRecords.filter((record) => record.studentType === 'returning').every((record) => record.channel == null), true)
})

test('後台訂單可用 studentType 或學員身分判斷新生', () => {
  assert.equal(studentTypeFromAdminOrder({ studentType: 'new' }), 'new')
  assert.equal(studentTypeFromAdminOrder({ registrationDetails: [{ label: '學員身分', value: '舊生' }] }), 'returning')
  assert.equal(studentTypeFromAdminOrder({ registrationDetails: [] }), null)
})

test('正式總覽只把新生報名傳給渠道統計，並帶上新生舊生欄位', async () => {
  const { readFileSync } = await import('node:fs')
  const overview = readFileSync(new URL('../components/admin/AdminSeasonOverview.tsx', import.meta.url), 'utf8')
  const adminRoute = readFileSync(new URL('../app/api/admin/route.ts', import.meta.url), 'utf8')
  const cache = readFileSync(new URL('../lib/admin-dashboard-cache.ts', import.meta.url), 'utf8')
  const statsPanel = readFileSync(new URL('../components/admin/AdminRegistrationChannelStats.tsx', import.meta.url), 'utf8')
  assert.match(overview, /summarizeNewStudentRegistrationChannels/)
  assert.match(overview, /studentTypeFromAdminOrder/)
  assert.match(overview, /NEW_STUDENT_REGISTRATION_CHANNEL_CONVERSION_DEFINITION/)
  assert.match(overview, /本季新生報名/)
  assert.doesNotMatch(overview, /示例資料/)
  assert.doesNotMatch(overview, /示例報名清單/)
  assert.match(adminRoute, /registration_identity, payment_submitted_at/)
  assert.match(adminRoute, /studentType: storedStudentType\(order\)/)
  assert.match(cache, /studentType: order\.studentType \?\? null/)
  assert.match(statsPanel, /sample \? <p className="rounded-full bg-amber-50/)
})

test('伺服器只在舊生推薦渠道接受推薦郵箱，並拒絕無效渠道', () => {
  const parsed = parseNewStudentRegistrationChannel({
    registrationChannel: 'returning_student_referral',
    referrer: ' Old@Example.com ',
  }, coaches)
  assert.equal(parsed.referrerEmail, 'old@example.com')
  const instagram = parseNewStudentRegistrationChannel({
    registrationChannel: 'instagram',
    referrer: 'old@example.com',
  }, coaches)
  assert.equal(instagram.referrerEmail, '')
  assert.throws(() => parseNewStudentRegistrationChannel({ registrationChannel: 'poster', referrer: '' }, coaches), /報名渠道/)
  assert.equal(registrationChannelFromStored({ payload: { registrationChannel: 'trial_class' } }), 'trial_class')
  assert.equal(registrationChannelFromStored({ payload: {} }), null)
  assert.equal(isMissingRegistrationChannelColumn({ code: 'PGRST204', message: "Could not find the 'registration_channel' column" }), true)
})
