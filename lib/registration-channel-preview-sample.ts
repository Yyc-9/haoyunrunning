import { registrationChannelLabel } from './registration-channel'
import {
  enrollmentStudentTypeFromStored,
  isNewStudentChannelStatRecord,
  summarizeNewStudentRegistrationChannels,
  summarizeRegistrationChannels,
  type RegistrationChannelStatSource,
} from './registration-channel-stats'

/** Sample enrollments for the admin overview preview. Not real student records. */
export const previewRegistrationChannelRecords: RegistrationChannelStatSource[] = [
  ...Array.from({ length: 8 }, (_, index) => ({ channel: 'instagram', status: index < 5 ? 'approved' : 'pending_review' })),
  ...Array.from({ length: 6 }, (_, index) => ({ channel: 'website_search', status: index < 4 ? 'approved' : 'pending_transfer' })),
  ...Array.from({ length: 5 }, (_, index) => ({ channel: 'trial_class', status: index < 4 ? 'approved' : 'pending_review' })),
  ...Array.from({ length: 4 }, (_, index) => ({ channel: 'coach_referral', status: index < 3 ? 'approved' : 'pending_transfer' })),
  ...Array.from({ length: 7 }, (_, index) => ({ channel: 'returning_student_referral', status: index < 6 ? 'approved' : 'rejected' })),
  ...Array.from({ length: 10 }, (_, index) => ({ channel: null, status: index < 7 ? 'approved' : 'pending_review' })),
]

export const previewRegistrationChannelStats = summarizeRegistrationChannels(previewRegistrationChannelRecords)

export type PreviewSeasonEnrollment = RegistrationChannelStatSource & {
  id: string
  displayName: string
  studentType: 'new' | 'returning'
}

const statusLabels: Record<string, string> = {
  approved: '已確認入帳',
  pending_review: '待人工核對',
  pending_transfer: '待匯款',
  rejected: '需補充',
}

function sampleRows(
  prefix: string,
  studentType: 'new' | 'returning',
  channel: string | null,
  statuses: string[],
): PreviewSeasonEnrollment[] {
  return statuses.map((status, index) => ({
    id: `${prefix}-${index + 1}`,
    displayName: `${studentType === 'new' ? '示例新生' : '示例舊生'} ${prefix}-${index + 1}`,
    studentType,
    channel,
    status,
  }))
}

/**
 * 示例季度報名：同時有新生與舊生。
 * 新生填寫渠道；舊生不填渠道。皆非真實學員資料。
 */
export const previewNewStudentChannelSeasonRecords: PreviewSeasonEnrollment[] = [
  ...sampleRows('IG', 'new', 'instagram', ['approved', 'approved', 'approved', 'pending_review']),
  ...sampleRows('WEB', 'new', 'website_search', ['approved', 'approved', 'pending_transfer']),
  ...sampleRows('TRY', 'new', 'trial_class', ['approved', 'pending_review']),
  ...sampleRows('COACH', 'new', 'coach_referral', ['approved', 'approved']),
  ...sampleRows('REF', 'new', 'returning_student_referral', ['approved']),
  ...sampleRows('OLD', 'returning', null, ['approved', 'approved', 'approved', 'approved', 'approved', 'pending_review', 'pending_transfer', 'rejected']),
]

export const previewNewStudentChannelStats = summarizeNewStudentRegistrationChannels(previewNewStudentChannelSeasonRecords)

export const previewNewStudentChannelSeasonSummary = {
  total: previewNewStudentChannelSeasonRecords.length,
  newCount: previewNewStudentChannelSeasonRecords.filter((record) => record.studentType === 'new').length,
  returningCount: previewNewStudentChannelSeasonRecords.filter((record) => record.studentType === 'returning').length,
  countedInPanel: previewNewStudentChannelSeasonRecords.filter(isNewStudentChannelStatRecord).length,
}

export function previewEnrollmentChannelLabel(record: PreviewSeasonEnrollment) {
  if (record.studentType === 'returning') return '舊生不填寫'
  return registrationChannelLabel(record.channel)
}

export function previewEnrollmentStatusLabel(status: string) {
  return statusLabels[status] ?? status
}

export function previewEnrollmentCountedInPanel(record: PreviewSeasonEnrollment) {
  return isNewStudentChannelStatRecord(record)
}

export function previewEnrollmentStudentTypeLabel(record: PreviewSeasonEnrollment) {
  return enrollmentStudentTypeFromStored(record) === 'returning' ? '舊生' : '新生'
}
