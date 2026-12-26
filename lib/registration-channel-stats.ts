import {
  REGISTRATION_CHANNEL_UNFILLED_LABEL,
  isRegistrationChannelId,
  registrationChannelLabel,
  registrationChannelOptions,
  type RegistrationChannelId,
} from './registration-channel'

export type EnrollmentStudentType = 'new' | 'returning'

export type RegistrationChannelStatSource = {
  channel?: string | null
  status: string
  studentType?: string | null
  registration_identity?: string | null
  payload?: Record<string, unknown> | null
}

/** 報名當下寫入 registration_identity，並同步保存在 payload.studentType。 */
export function enrollmentStudentTypeFromStored(record: {
  studentType?: unknown
  registration_identity?: unknown
  payload?: Record<string, unknown> | null
}): EnrollmentStudentType | null {
  const candidates = [record.registration_identity, record.studentType, record.payload?.studentType]
  for (const value of candidates) {
    if (value === 'new' || value === 'returning') return value
  }
  return null
}

export function isNewStudentChannelStatRecord(record: {
  studentType?: unknown
  registration_identity?: unknown
  payload?: Record<string, unknown> | null
}) {
  return enrollmentStudentTypeFromStored(record) === 'new'
}

/** 後台訂單優先用 studentType；完整名單載入後也可從「學員身分」還原。 */
export function studentTypeFromAdminOrder(order: {
  studentType?: unknown
  registration_identity?: unknown
  payload?: Record<string, unknown> | null
  registrationDetails?: Array<{ label: string; value: string }>
}): EnrollmentStudentType | null {
  const stored = enrollmentStudentTypeFromStored(order)
  if (stored) return stored
  const label = order.registrationDetails?.find((item) => item.label === '學員身分')?.value ?? ''
  if (label.includes('新生')) return 'new'
  if (label.includes('舊生')) return 'returning'
  return null
}

export type RegistrationChannelStatRow = {
  channel: RegistrationChannelId | 'unfilled'
  label: string
  registrationCount: number
  approvedCount: number
  share: number
  conversionRate: number
}

export type RegistrationChannelStats = {
  totalRegistrations: number
  rows: RegistrationChannelStatRow[]
}

/**
 * 轉化率：該渠道報名裡，狀態為已確認入帳（approved）的比例。
 * 分母是該渠道全部報名（含待匯款、待核對、已入帳、需補充）。
 * 沒有渠道資料的舊報名歸入「未填寫」，不回填。
 */
export const REGISTRATION_CHANNEL_CONVERSION_DEFINITION =
  '轉化率＝該渠道已確認入帳的報名數 ÷ 該渠道報名數。已確認入帳指狀態為 approved。沒有渠道資料的舊報名顯示為未填寫，不回填。'

function ratio(part: number, total: number) {
  if (total <= 0) return 0
  return part / total
}

/** 轉化率面板只收新生報名。舊生不填渠道，也不進入總數、佔比、轉化率或未填寫。 */
export const NEW_STUDENT_REGISTRATION_CHANNEL_CONVERSION_DEFINITION =
  '只統計新生報名。轉化率＝該渠道已確認入帳的新生報名數 ÷ 該渠道新生報名數。已確認入帳指狀態為 approved。舊生照常報名，不填寫報名渠道，也不進入此面板。沒有渠道資料的新生舊報名顯示為未填寫，不回填。'

export function summarizeNewStudentRegistrationChannels(records: RegistrationChannelStatSource[]): RegistrationChannelStats {
  return summarizeRegistrationChannels(records.filter(isNewStudentChannelStatRecord))
}

export function summarizeRegistrationChannels(records: RegistrationChannelStatSource[]): RegistrationChannelStats {
  const buckets = new Map<RegistrationChannelId | 'unfilled', { registrationCount: number; approvedCount: number }>()
  for (const option of registrationChannelOptions) {
    buckets.set(option.id, { registrationCount: 0, approvedCount: 0 })
  }
  buckets.set('unfilled', { registrationCount: 0, approvedCount: 0 })

  for (const record of records) {
    const key = isRegistrationChannelId(record.channel) ? record.channel : 'unfilled'
    const bucket = buckets.get(key)!
    bucket.registrationCount += 1
    if (record.status === 'approved') bucket.approvedCount += 1
  }

  const totalRegistrations = records.length
  const rows: RegistrationChannelStatRow[] = [
    ...registrationChannelOptions.map((option) => {
      const bucket = buckets.get(option.id)!
      return {
        channel: option.id,
        label: option.label,
        registrationCount: bucket.registrationCount,
        approvedCount: bucket.approvedCount,
        share: ratio(bucket.registrationCount, totalRegistrations),
        conversionRate: ratio(bucket.approvedCount, bucket.registrationCount),
      }
    }),
    {
      channel: 'unfilled',
      label: REGISTRATION_CHANNEL_UNFILLED_LABEL,
      registrationCount: buckets.get('unfilled')!.registrationCount,
      approvedCount: buckets.get('unfilled')!.approvedCount,
      share: ratio(buckets.get('unfilled')!.registrationCount, totalRegistrations),
      conversionRate: ratio(buckets.get('unfilled')!.approvedCount, buckets.get('unfilled')!.registrationCount),
    },
  ]

  return { totalRegistrations, rows }
}

export function formatChannelPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`
}

export function channelLabelForStoredValue(channel: unknown) {
  return registrationChannelLabel(channel)
}
