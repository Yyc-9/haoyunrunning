import Link from 'next/link'
import CoachStudentsClient from '@/app/coach/students/CoachStudentsClient'
import { sampleAdminRoster, sampleCoachRoster } from '../sample'

export const metadata = {
  title: '學員列表預覽',
  robots: { index: false, follow: false },
}

export default async function CoachStudentsPreviewPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const params = await searchParams
  const admin = params.role === 'admin'
  return (
    <div className="pb-24 md:pb-0">
      <p className="bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">介面預覽使用範例資料，沒有讀取正式學員名單。{admin ? '目前是超級管理員視角。' : '目前是任課教練視角。'}</p>
      <p className="bg-white px-4 py-2 text-center text-sm font-bold">
        <Link className={admin ? 'text-apple-gray-500' : 'text-black underline'} href="/preview/coach-workspace/students?role=coach">教練視角</Link>
        <span className="px-3 text-apple-gray-400">/</span>
        <Link className={admin ? 'text-black underline' : 'text-apple-gray-500'} href="/preview/coach-workspace/students?role=admin">超級管理員視角</Link>
      </p>
      <CoachStudentsClient previewRoster={admin ? sampleAdminRoster : sampleCoachRoster} />
    </div>
  )
}
