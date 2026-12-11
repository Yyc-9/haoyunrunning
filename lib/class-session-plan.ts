const marker = '[[class-session]]'

export type ClassSessionPlan = {
  courseSeasonCourseId: string
  sessionDate: string
  startTime: string
  title: string
  body: string
  publishedAt: string
}

export function encodeClassSessionPlan(plan: ClassSessionPlan) {
  return marker + JSON.stringify(plan)
}

export function parseClassSessionPlan(note: string): ClassSessionPlan | null {
  if (!note.startsWith(marker)) return null
  try {
    const value = JSON.parse(note.slice(marker.length)) as Partial<ClassSessionPlan>
    if (!value.courseSeasonCourseId || !value.sessionDate || !value.publishedAt) return null
    return {
      courseSeasonCourseId: value.courseSeasonCourseId,
      sessionDate: value.sessionDate,
      startTime: value.startTime || '',
      title: value.title || '',
      body: value.body || '',
      publishedAt: value.publishedAt,
    }
  } catch {
    return null
  }
}

function sessionStart(sessionDate: string, startTime: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate) || !/^\d{2}:\d{2}/.test(startTime)) return null
  const time = new Date(`${sessionDate}T${startTime.slice(0, 5)}:00+08:00`).getTime()
  return Number.isFinite(time) ? time : null
}

export function todayPlanState(input: {
  sessionDate: string
  startTime: string
  now: Date
  published: boolean
  gpsUnlocked: boolean
}) {
  const visible = classPlanVisible(input)
  if (visible) return 'open' as const
  if (!input.published) return 'unpublished' as const
  return 'locked' as const
}

/** 已發布的課表：GPS 打卡成功立刻可見；否則要到上課前 1 小時。 */
export function classPlanVisible(input: {
  sessionDate: string
  startTime: string
  now: Date
  published: boolean
  gpsUnlocked: boolean
}) {
  if (!input.published) return false
  if (input.gpsUnlocked) return true
  const start = sessionStart(input.sessionDate, input.startTime)
  if (start === null) return false
  return input.now.getTime() >= start - 60 * 60_000
}

export function visibleClassPlans<T extends { id: string; note: string; coach_id?: string }>(input: {
  rows: readonly T[]
  courseIds: ReadonlySet<string>
  unlockedKeys: ReadonlySet<string>
  now: Date
}) {
  return input.rows.flatMap((row) => {
    const plan = parseClassSessionPlan(row.note)
    if (!plan || !input.courseIds.has(plan.courseSeasonCourseId)) return []
    const visible = classPlanVisible({
      sessionDate: plan.sessionDate,
      startTime: plan.startTime,
      now: input.now,
      published: Boolean(plan.publishedAt),
      gpsUnlocked: input.unlockedKeys.has(`${plan.courseSeasonCourseId}:${plan.sessionDate}`),
    })
    return visible ? [{ ...plan, id: row.id, coachId: row.coach_id ?? '' }] : []
  })
}

/** 到了上課前 1 小時仍未發布，提醒教練。課後 3 小時不再彈。 */
export function coachPlanReminderDue(input: {
  sessionDate: string
  startTime: string
  now: Date
  published: boolean
}) {
  if (input.published) return false
  const start = sessionStart(input.sessionDate, input.startTime)
  if (start === null) return false
  const now = input.now.getTime()
  return now >= start - 60 * 60_000 && now <= start + 3 * 60 * 60_000
}
