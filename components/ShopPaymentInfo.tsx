'use client'

import { useEffect, useState } from 'react'
import PaymentInfoCard, { type PaymentInfo } from '@/components/PaymentInfoCard'
import { useAuth } from '@/app/providers'
import { supabase } from '@/lib/supabase'

export default function ShopPaymentInfo() {
  const { isLoggedIn, isLoading: isAuthLoading } = useAuth()
  const [info, setInfo] = useState<PaymentInfo | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    async function loadPaymentInfo() {
      setInfo(null)
      setError('')
      if (isAuthLoading) return
      if (!isLoggedIn) {
        if (active) setError('請先登入後再查看匯款資料。')
        return
      }
      try {
        const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
        if (!session?.access_token) throw new Error('請先登入後再查看匯款資料。')
        const response = await fetch('/api/shop/payment-info?format=json&flow=checkout', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || '匯款資料暫時無法讀取。')
        if (active) setInfo(result)
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : '匯款資料暫時無法讀取，請重新整理後再試。')
      }
    }
    void loadPaymentInfo()
    return () => { active = false }
  }, [isAuthLoading, isLoggedIn])
  return info ? <PaymentInfoCard info={info} /> : <p role={error ? 'alert' : 'status'} className="p-4 text-sm">{error || '正在讀取匯款資料…'}</p>
}
