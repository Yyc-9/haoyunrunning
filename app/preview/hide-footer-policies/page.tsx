import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: '隱藏頁腳服務與規範預覽 - 好運跑班',
  robots: { index: false, follow: false },
}

const policyPages = [
  { name: '隱私權政策', href: '/privacy' },
  { name: '課程服務條款', href: '/terms' },
  { name: '取消與退費政策', href: '/refund-policy' },
  { name: '電子發票說明', href: '/invoice' },
]

export default function HideFooterPoliciesPreviewPage() {
  return (
    <div className="bg-white px-4 pb-16 pt-28 sm:px-6 md:pt-32">
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
          這是預覽。正式站頁腳維持原樣。此頁只隱藏頁腳「服務與規範」欄，四個規範頁面仍可直接開啟。
        </p>
        <div>
          <h1 className="text-2xl font-black text-black">隱藏頁腳服務與規範</h1>
          <p className="mt-3 text-sm leading-7 text-apple-gray-600">
            請向下查看頁腳。其餘三欄、品牌區、底部版權與按鈕維持不變。
          </p>
        </div>
        <div className="rounded-2xl border border-black/10 bg-apple-gray-50 p-5">
          <h2 className="text-sm font-black text-black">規範頁面仍可直接開啟</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {policyPages.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className="text-sm font-semibold text-black underline underline-offset-4">
                  {page.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
