export type ReturningStudentMatch = {
  name: string
}

export type PriorApprovedEnrollment = {
  email: string
  seasonId: string | null
  status: string
  /** Season status is recorded for audits only. Archived seasons still count. */
  seasonStatus?: string | null
}

export function normalizeStudentEmail(email: string) {
  return email.trim().toLowerCase()
}

/**
 * Returning-student identity is email-only.
 * A match is the historical list, or an approved enrollment in any other season,
 * including completed and archived quarters. Current-season rows do not count.
 */
export function matchReturningStudent(options: {
  email: string
  currentSeasonId: string
  legacyEmails: Iterable<string>
  priorEnrollments: PriorApprovedEnrollment[]
}) {
  const email = normalizeStudentEmail(options.email)
  if (!email) return false

  for (const legacyEmail of options.legacyEmails) {
    if (normalizeStudentEmail(legacyEmail) === email) return true
  }

  return options.priorEnrollments.some((enrollment) => (
    enrollment.status === 'approved'
    && Boolean(enrollment.seasonId)
    && enrollment.seasonId !== options.currentSeasonId
    && normalizeStudentEmail(enrollment.email) === email
  ))
}
