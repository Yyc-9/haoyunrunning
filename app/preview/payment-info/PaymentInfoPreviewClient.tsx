'use client'

import PaymentInfoCard from '@/components/PaymentInfoCard'

const previewPaymentDisplay = {
  bankName: '預覽銀行',
  bankCode: '000',
  accountNumber: '000000000000',
  qrCodeUrl: '',
}

export default function PaymentInfoPreviewClient() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-24">
      <p className="text-sm font-black text-amber-800">預覽 · 不寫入資料庫 · 正式站不動</p>
      <h1 className="mt-2 text-2xl font-black text-apple-gray-900">匯款資料卡片</h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-apple-gray-600">
        課程報名、站內通知與商店結帳都使用這張卡片。複製按鈕在圖上，分別挨著銀行機構、銀行代碼與匯款帳號。此預覽只顯示示意資料，不含正式收款帳號。
      </p>

      <section className="mt-8" aria-label="報名步驟與結帳欄寬">
        <h2 className="text-sm font-black text-apple-gray-500">報名步驟、商店結帳的欄寬</h2>
        <div className="mt-4 overflow-hidden rounded-lg border border-black/10 bg-[#f5f1eb] p-2">
          <PaymentInfoCard info={previewPaymentDisplay} />
        </div>
      </section>

      <section className="mt-10 max-w-[340px]" aria-label="報名頁側欄寬度">
        <h2 className="text-sm font-black text-apple-gray-500">報名頁右側欄寬</h2>
        <div className="mt-4 overflow-hidden rounded-lg border border-black/10 bg-white p-5">
          <div className="overflow-hidden rounded-lg border border-black/10 bg-[#f5f1eb] p-2">
            <PaymentInfoCard info={previewPaymentDisplay} />
          </div>
        </div>
      </section>
    </main>
  )
}
