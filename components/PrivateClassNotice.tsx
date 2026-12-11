'use client'

import { useEffect, useState } from 'react'
import PrivateClassCards from '@/components/PrivateClassCards'
import type { PrivateClassView } from '@/lib/yyc-private-classes'
import { supabase } from '@/lib/supabase'

export default function PrivateClassNotice({ focus }: { focus: 'duty' | 'enrollment' | 'both' }) {
  const [view, setView] = useState<PrivateClassView | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      const { data: { session } } = supabase ? await supabase.auth.getSession() : { data: { session: null } }
      if (!session?.access_token) return
      const response = await fetch('/api/account/private-classes', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const payload = await response.json().catch(() => ({})) as { classes?: PrivateClassView | null }
      if (!active || !response.ok || !payload.classes) return
      setView(payload.classes)
    })()
    return () => { active = false }
  }, [])

  if (!view) return null
  return <div className="mb-6"><PrivateClassCards view={view} focus={focus} /></div>
}
