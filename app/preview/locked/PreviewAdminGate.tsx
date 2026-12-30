'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Loader2, LockKeyhole } from 'lucide-react'
import { useAuth } from '@/app/providers'
import { supabase } from '@/lib/supabase'
import { safePreviewNextPath } from '@/lib/preview-access'

export default function PreviewAdminGate() {
  const { user, isLoggedIn, isLoading } = useAuth()
  const searchParams = useSearchParams()
  const nextPath = safePreviewNextPath(searchParams.get('next'))
  const [error, setError] = useState('')
  const [unlocking, setUnlocking] = useState(false)

  useEffect(() => {
    if (isLoading || !isLoggedIn || user?.role !== 'admin') return
    let active = true

    async function unlockPreview() {
      setUnlocking(true)
      setError('')
      try {
        const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
        if (!session?.access_token) throw new Error('請先登入管理員帳號。')
        const response = await fetch('/api/preview/access', {
          method: 'POST',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        const payload = await response.json().catch(() => ({})) as { error?: string }
        if (!response.ok) throw new Error(payload.error || '預覽頁權限暫時無法確認。')
        if (active) window.location.replace(nextPath)
      } catch (unlockError) {
        if (active) setError(unlockError instanceof Error ? unlockError.message : '預覽頁權限暫時無法確認。')
      } finally {
        if (active) setUnlocking(false)
      }
    }

    void unlockPreview()
    return () => { active = false }
  }, [isLoading, isLoggedIn, nextPath, user?.role])

  const waiting = isLoading || unlocking || (isLoggedIn && user?.role === 'admin' && !error)
  const message = !isLoggedIn
    ? '請先登入管理員帳號。'
    : user?.role !== 'admin'
      ? '只有超級管理員可以開啟預覽頁。'
      : error

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      {waiting ? <Loader2 className="h-8 w-8 animate-spin text-apple-gray-500" /> : <LockKeyhole className="h-8 w-8 text-apple-gray-500" />}
      <h1 className="mt-4 text-2xl font-black text-apple-gray-900">預覽頁需管理員登入</h1>
      <p className="mt-3 text-sm leading-7 text-apple-gray-600">
        {waiting ? '正在確認管理員權限…' : (message || '正式站的預覽頁只開放給已登入的超級管理員。')}
      </p>
      {!waiting ? (
        <Link href="/" className="apple-button-primary mt-6 inline-flex px-6 py-3">返回首頁</Link>
      ) : null}
    </main>
  )
}
