/** 只在程式裡、只對這個 profiles.id 生效。不要寫進 signup_leads、coachKeys 或 course_coach_memberships。 */
export const YYC_ACCOUNT_ID = 'e08b5f94-b536-42ab-8455-9d450ebba845'

export type PrivateClassRef = {
  seasonCode: string
  seasonName: string
  courseSlug: string
  courseName: string
}

export type PrivateClassView = {
  accountName: string
  nickname: string
  duty: PrivateClassRef
  enrollment: PrivateClassRef
}

const dutyClass: PrivateClassRef = {
  seasonCode: '2026-Q4',
  seasonName: '2026 第四季',
  courseSlug: 'hsinchu-morning-run-wednesday',
  courseName: '2026Q4週三新竹早鳥班',
}

const enrollmentClass: PrivateClassRef = {
  seasonCode: '2026-Q4',
  seasonName: '2026 第四季',
  courseSlug: 'zhubei-night-run-monday',
  courseName: '2026Q4週一竹北夜跑班',
}

export function privateClassesFor(userId: string | null | undefined): PrivateClassView | null {
  if (userId !== YYC_ACCOUNT_ID) return null
  return {
    accountName: 'yc Y (Yyc)',
    nickname: 'yyc',
    duty: dutyClass,
    enrollment: enrollmentClass,
  }
}
