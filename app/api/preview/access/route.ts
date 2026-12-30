import { NextRequest, NextResponse } from 'next/server'
import { getAdminProfile } from '@/lib/admin-auth'
import {
  PREVIEW_ACCESS_COOKIE,
  PREVIEW_ACCESS_MAX_AGE_SECONDS,
  createPreviewAccessCookie,
} from '@/lib/preview-access'
import { getAuthedUser } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } })

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthedUser(request.headers.get('authorization'))
    if (!user) return json({ error: '請先登入管理員帳號。' }, 401)
    if (!await getAdminProfile(user)) return json({ error: '只有超級管理員可以開啟預覽頁。' }, 403)

    const cookie = await createPreviewAccessCookie(user.id)
    if (!cookie) return json({ error: '預覽頁權限暫時無法確認。' }, 503)

    const response = json({ ok: true })
    response.cookies.set({
      name: PREVIEW_ACCESS_COOKIE,
      value: cookie,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/preview',
      maxAge: PREVIEW_ACCESS_MAX_AGE_SECONDS,
    })
    return response
  } catch {
    return json({ error: '預覽頁權限暫時無法確認。' }, 503)
  }
}
