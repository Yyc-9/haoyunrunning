import { NextRequest, NextResponse } from 'next/server'
import { loadPublicShopProducts } from '@/lib/shop-products-server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const noStoreHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

function unavailable(message = '商品資料暫時無法載入。') {
  return NextResponse.json(
    { products: [], product: null, source: 'unavailable', error: message },
    { status: 503, headers: noStoreHeaders }
  )
}

export async function GET(request: NextRequest) {
  const requestedId = request.nextUrl.searchParams.get('id')?.trim() ?? ''
  const { products, error } = await loadPublicShopProducts(requestedId)
  if (error) return unavailable(error)
  return NextResponse.json(
    { products, product: products[0] ?? null, source: 'database' },
    { headers: noStoreHeaders }
  )
}
