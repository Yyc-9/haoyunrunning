'use client'

import PaymentInfoCard from '@/components/PaymentInfoCard'
import { legacyPaymentDisplay } from '@/lib/payment-display'

export default function PaymentInfoPreviewClient() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-24">
      <p className="text-sm font-black text-amber-800">預覽 · 不寫入資料庫 · 正式站不動</p>
      <h1 className="mt-2 text-2xl font-black text-apple-gray-900">匯款資料卡片</h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-apple-gray-600">
        課程報名、站內通知與商店結帳都使用這張卡片。畫面換成較清楚的匯款資料圖，圖下三個複製按鈕分別對應銀行機構、銀行代碼與匯款帳號，複製的是網站目前使用的匯款資料。
      </p>

      <section className="mt-8" aria-label="報名步驟與結帳欄寬">
        <h2 className="text-sm font-black text-apple-gray-500">報名步驟、商店結帳的欄寬</h2>
        <div className="mt-4 overflow-hidden rounded-lg border border-black/10 bg-[#f5f1eb] p-2">
          <PaymentInfoCard info={legacyPaymentDisplay} />
        </div>
      </section>

      <section className="mt-10 max-w-[340px]" aria-label="報名頁側欄寬度">
        <h2 className="text-sm font-black text-apple-gray-500">報名頁右側欄寬</h2>
        <div className="mt-4 overflow-hidden rounded-lg border border-black/10 bg-white p-5">
          <div className="overflow-hidden rounded-lg border border-black/10 bg-[#f5f1eb] p-2">
            <PaymentInfoCard info={legacyPaymentDisplay} />
          </div>
        </div>
      </section>
    </main>
  )
}
