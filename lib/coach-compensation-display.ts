/** 薪酬展示先關閉。課次上的課酬狀態仍會計算，之後把開關改回 true 即可恢復畫面與接口欄位。 */
export const SHOW_COACH_COMPENSATION_UI = false

type CompensationFields = {
  salaryStatus?: unknown
  salaryStatusLabel?: unknown
}

export function coachDutyItemForDisplay<T extends CompensationFields>(item: T): T {
  if (SHOW_COACH_COMPENSATION_UI) return item
  const visible = { ...item }
  delete visible.salaryStatus
  delete visible.salaryStatusLabel
  return visible
}

export function coachDutyItemsForDisplay<T extends CompensationFields>(items: T[]): T[] {
  return items.map((item) => coachDutyItemForDisplay(item))
}
