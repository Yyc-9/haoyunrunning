export const pointGifts = [
  { slug: 'sticker', name: '好運貼紙', cost: 90, note: '上課時由班級教練線下交給你。' },
  { slug: 'gel', name: '能量膠', cost: 500, note: '上課時由班級教練線下交給你。' },
  { slug: 'towel', name: '跑班毛巾', cost: 1000, note: '上課時由班級教練線下交給你。' },
] as const

export type PointGiftSlug = (typeof pointGifts)[number]['slug']

export function rankByPoints(rows: readonly { id: string; name: string; points: number }[]) {
  return [...rows]
    .sort((first, second) => second.points - first.points || first.name.localeCompare(second.name, 'zh-Hant'))
    .map((row, index) => ({ ...row, rank: index + 1 }))
}

/** 有任課教練就進該班教練隊列；沒有教練或無法歸屬時由超級管理員兜底。 */
export function redemptionAssignee(coachProfileIds: readonly string[]) {
  const ids = [...new Set(coachProfileIds.map((id) => id.trim()).filter(Boolean))]
  if (ids.length === 0) return { assignee: 'super_admin' as const, coachProfileIds: [] as string[] }
  return { assignee: 'coach' as const, coachProfileIds: ids }
}

export function redemptionQueueLabel(input: { assignee: 'coach' | 'super_admin'; className: string; coachName: string }) {
  if (input.assignee === 'coach' && input.coachName) return `${input.className || '所屬班級'} · ${input.coachName} 的兌換隊列`
  if (input.assignee === 'coach') return `${input.className || '所屬班級'}教練的兌換隊列`
  return '超級管理員兌換隊列'
}

export function giftBySlug(slug: string) {
  return pointGifts.find((gift) => gift.slug === slug) ?? null
}

/** 完賽時間，例如 1:45:20 或 21:30。空字串代表這不是成績上傳。 */
export function raceResultNote(finishTime: string) {
  const time = finishTime.trim()
  if (!time) return null
  if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(time)) return null
  return `完賽成績：${time}`
}
