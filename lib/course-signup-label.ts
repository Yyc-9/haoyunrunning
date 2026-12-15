export type CourseSignupSurface = 'detail' | 'mobile-bar'

export function courseSignupButtonLabel({
  enrollmentOpen,
  loggedIn,
  english,
  surface,
}: {
  enrollmentOpen: boolean
  loggedIn: boolean
  english: boolean
  surface: CourseSignupSurface
}) {
  if (!enrollmentOpen) return english ? 'Ask about a late join' : '詢問插班或下一季'
  if (loggedIn) return english ? 'Register now' : '立即報名'
  if (surface === 'mobile-bar') return english ? 'Confirm fee' : '確認費用並報名'
  return english ? 'Sign in to confirm the fee and register' : '登入後確認費用並報名'
}
