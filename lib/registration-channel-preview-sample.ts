import { summarizeRegistrationChannels, type RegistrationChannelStatSource } from './registration-channel-stats'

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
