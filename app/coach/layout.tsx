import CoachAccessLayout from './CoachAccessLayout'

export const dynamic = 'force-dynamic'

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return <CoachAccessLayout>{children}</CoachAccessLayout>
}
