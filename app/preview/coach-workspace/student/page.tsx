import CoachStudentHandoff from '@/components/coach/CoachStudentHandoff'

export const metadata = {
  title: '學員看板預覽',
  robots: { index: false, follow: false },
}

export default function StudentHandoffPreviewPage() {
  return <CoachStudentHandoff name="範例教練" />
}
