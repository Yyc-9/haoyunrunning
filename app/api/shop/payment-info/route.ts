import { getPaymentDisplay, paymentDisplayImage } from '@/lib/payment-display-server'
import { getAuthedUser } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthedUser(request.headers.get('authorization')).catch(() => null)
    if (!user) {
      return NextResponse.json({ error: '請先登入後再查看匯款資料。' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
    }
    const params = new URL(request.url).searchParams
    if (params.get('flow') !== 'checkout') {
      return NextResponse.json({ error: '請從商店結帳流程查看匯款資料。' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
    }
    if (params.get('format') === 'json') return NextResponse.json((await getPaymentDisplay()).info, { headers: { 'Cache-Control': 'private, no-store' } })
    const image = await paymentDisplayImage()
    return new NextResponse(image.bytes, {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'Content-Disposition': `inline; filename="${image.filename}"`,
        'Content-Type': image.contentType,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return NextResponse.json({ error: '匯款資料圖片目前無法讀取。' }, { status: 500 })
  }
}
