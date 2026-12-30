import type { Metadata } from 'next'
import { Suspense } from 'react'
import PreviewAdminGate from './PreviewAdminGate'

export const metadata: Metadata = {
  title: '預覽頁需管理員登入 - 好運跑班',
  robots: { index: false, follow: false },
}

export default function PreviewLockedPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-xl px-4 py-24 text-center text-sm text-apple-gray-600">正在確認管理員權限…</main>}>
      <PreviewAdminGate />
    </Suspense>
  )
}
