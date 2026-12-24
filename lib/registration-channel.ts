export const REGISTRATION_CHANNEL_IDS = [
  'instagram',
  'website_search',
  'trial_class',
  'coach_referral',
  'returning_student_referral',
] as const

export type RegistrationChannelId = (typeof REGISTRATION_CHANNEL_IDS)[number]

export type RegistrationChannelOption = {
  id: RegistrationChannelId
  label: string
}

export const registrationChannelOptions: RegistrationChannelOption[] = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'website_search', label: '網站搜尋' },
  { id: 'trial_class', label: '體驗課' },
  { id: 'coach_referral', label: '教練推薦' },
  { id: 'returning_student_referral', label: '舊生推薦（優惠）' },
]

export const REGISTRATION_CHANNEL_UNFILLED_LABEL = '未填寫'

/** Shown next to the new-student channel question. Matches current referral pricing rules; no invented amounts. */
export const RETURNING_STUDENT_REFERRAL_REMINDER =
  '選擇「舊生推薦」可享推薦優惠。請填寫推薦舊生的好運跑班報名信箱；核對通過後，整季新生適用該班舊生價，插班採用推薦費率，學員身分仍為新生。推薦資格會以舊生名單或已確認入帳的報名記錄自動核對。'

export type RegistrationChannelAnswer = {
  channel: RegistrationChannelId | ''
  coachKey: string
  coachName: string
  referrerEmail: string
}

export type RegistrationChannelCoachOption = {
  coachKey: string
  displayName: string
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isRegistrationChannelId(value: unknown): value is RegistrationChannelId {
  return typeof value === 'string' && (REGISTRATION_CHANNEL_IDS as readonly string[]).includes(value)
}

export function registrationChannelLabel(channel: unknown) {
  if (!isRegistrationChannelId(channel)) return REGISTRATION_CHANNEL_UNFILLED_LABEL
  return registrationChannelOptions.find((option) => option.id === channel)?.label ?? REGISTRATION_CHANNEL_UNFILLED_LABEL
}

export function emptyRegistrationChannelAnswer(): RegistrationChannelAnswer {
  return { channel: '', coachKey: '', coachName: '', referrerEmail: '' }
}

/** Only the returning-student referral option supplies the existing referrer email used for pricing. */
export function referrerEmailFromChannel(answer: Pick<RegistrationChannelAnswer, 'channel' | 'referrerEmail'>) {
  if (answer.channel !== 'returning_student_referral') return ''
  return answer.referrerEmail.trim().toLowerCase()
}

export function validateNewStudentRegistrationChannel(
  answer: RegistrationChannelAnswer,
  coaches: RegistrationChannelCoachOption[],
) {
  if (!isRegistrationChannelId(answer.channel)) {
    throw new Error('請選擇報名渠道。')
  }
  if (answer.channel === 'coach_referral') {
    const coach = coaches.find((item) => item.coachKey === answer.coachKey)
    if (!coach) throw new Error('請選擇推薦教練的名字。')
  }
  if (answer.channel === 'returning_student_referral') {
    const email = answer.referrerEmail.trim().toLowerCase()
    if (!email) throw new Error('請填寫舊生的電子郵件。')
    if (!emailPattern.test(email)) throw new Error('請填寫正確的舊生電子郵件。')
  }
}

export function registrationChannelCoachOptions(
  profiles: Array<{ coachKey: string; displayName: string; published?: boolean }>,
): RegistrationChannelCoachOption[] {
  return profiles
    .filter((profile) => profile.published !== false && profile.displayName.trim())
    .map((profile) => ({ coachKey: profile.coachKey, displayName: profile.displayName.trim() }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'zh-Hant'))
}

export type StoredRegistrationChannel = {
  channel: RegistrationChannelId
  coachKey: string
  coachName: string
  referrerEmail: string
}

export function parseNewStudentRegistrationChannel(
  input: {
    registrationChannel?: unknown
    registrationChannelCoachKey?: unknown
    registrationChannelCoachName?: unknown
    referrer?: unknown
  },
  coaches: RegistrationChannelCoachOption[],
): StoredRegistrationChannel {
  const answer: RegistrationChannelAnswer = {
    channel: isRegistrationChannelId(input.registrationChannel) ? input.registrationChannel : '',
    coachKey: typeof input.registrationChannelCoachKey === 'string' ? input.registrationChannelCoachKey.trim() : '',
    coachName: typeof input.registrationChannelCoachName === 'string' ? input.registrationChannelCoachName.trim() : '',
    referrerEmail: typeof input.referrer === 'string' ? input.referrer : '',
  }
  validateNewStudentRegistrationChannel(answer, coaches)
  const coach = coaches.find((item) => item.coachKey === answer.coachKey)
  return {
    channel: answer.channel as RegistrationChannelId,
    coachKey: answer.channel === 'coach_referral' ? coach?.coachKey ?? '' : '',
    coachName: answer.channel === 'coach_referral' ? coach?.displayName ?? '' : '',
    referrerEmail: referrerEmailFromChannel(answer),
  }
}

export function registrationChannelFromStored(record: {
  registration_channel?: unknown
  payload?: Record<string, unknown> | null
}) {
  if (isRegistrationChannelId(record.registration_channel)) return record.registration_channel
  const payloadChannel = record.payload?.registrationChannel
  return isRegistrationChannelId(payloadChannel) ? payloadChannel : null
}

export function isMissingRegistrationChannelColumn(error: { code?: string; message?: string } | null | undefined) {
  const message = error?.message ?? ''
  return error?.code === 'PGRST204' || /registration_channel/.test(message)
}
