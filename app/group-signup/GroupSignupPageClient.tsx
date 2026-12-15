'use client'

import Link from 'next/link'
import { ArrowLeft, UsersRound } from 'lucide-react'
import { useSiteContent } from '@/app/site-content-provider'
import MobileContextHeader from '@/components/MobileContextHeader'
import { GROUP_DESCRIPTION, isGroupPractice } from '@/lib/group-practice'

export default function GroupSignupPageClient() {
  const { activities, sourceActivities, brand } = useSiteContent()
  const activity = activities[sourceActivities.findIndex(isGroupPractice)]

  return (
    <div className="mobile-focused-main min-h-screen bg-white pb-16 pt-24">
      <MobileContextHeader backHref="/" backLabel="首頁" title="團練說明" />
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
        <Link href="/" className="mb-10 hidden min-h-11 items-center gap-2 text-sm font-semibold text-apple-gray-600 hover:text-apple-blue md:inline-flex">
          <ArrowLeft className="h-4 w-4" /> 返回首頁
        </Link>
        <p className="mb-4 flex items-center gap-2 font-semibold text-apple-blue"><UsersRound className="h-5 w-5" /> 團練說明</p>
        <h1 className="text-3xl font-black leading-tight text-apple-gray-900 sm:text-5xl">{activity?.title ?? '好運跑班 X 週末團練'}</h1>
        <section aria-labelledby="group-why" className="mt-10">
          <h2 id="group-why" className="mb-5 text-xl font-bold text-apple-gray-900">為什麼我們一起團練</h2>
          <p className="whitespace-pre-wrap break-words text-base leading-8 text-apple-gray-700 sm:text-lg sm:leading-9">{activity?.description ?? GROUP_DESCRIPTION}</p>
        </section>
        <section aria-labelledby="group-join" className="mt-10 rounded-2xl border border-apple-gray-200 bg-apple-gray-50 p-5 sm:p-8">
          <h2 id="group-join" className="text-xl font-bold text-apple-gray-900">如何參加團練</h2>
          <ol className="mt-5 list-decimal space-y-3 pl-5 text-base leading-7 text-apple-gray-700">
            <li>已加入 LINE 大家庭的學員，可查看當次團練記事本。</li>
            <li>依記事本說明登記參加；需要更改或取消，也請在同一則記事本更新。</li>
            <li>出發前確認群內最新公告的日期、時間與集合地點。</li>
          </ol>
          <p className="mt-6 text-base font-semibold leading-7 text-apple-gray-900">團練報名與人數統計，統一以 LINE 大家庭記事本為準。網站不另外收集報名資料。</p>
          <p className="mt-4 text-base leading-7 text-apple-gray-700">週末團練是免費活動，不是付費課程／班級。付費班請從課表報名。若你還不在 LINE 大家庭，請先透過 Instagram 詢問；這個網站沒有 LINE 加入連結、ID 或 QR code。</p>
          <a href={brand.instagramUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center text-sm font-bold text-apple-blue">好運官方Instagram</a>
        </section>
      </div>
    </div>
  )
}
