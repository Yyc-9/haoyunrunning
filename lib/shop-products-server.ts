import 'server-only'
import { shopProductFromRow, type ShopProduct, type ShopProductRow } from '@/lib/shop-products'
import { supabaseAdmin } from '@/lib/supabase-server'

function isOptionalSchemaError(error: { code?: string; message?: string } | null) {
  if (!error) return false

  return (
    error.code === '42P01' ||
    error.code === '42703' ||
    /schema cache|does not exist|column .* does not exist/i.test(error.message ?? '')
  )
}

export async function loadPublicShopProducts(requestedId = ''): Promise<{
  products: ShopProduct[]
  error: string | null
}> {
  if (!supabaseAdmin) return { products: [], error: '商品資料服務尚未設定。' }

  try {
    const { data, error } = await supabaseAdmin
      .from('shop_products')
      .select('id, name, category, price, price_label, image, video, rating, reviews, tags, summary, description, gallery, highlights, specifications, usage_notes, external_url, variants, sizes, stock_quantity, stock_by_size, is_preorder, active')
      .eq('active', true)
      .is('deleted_at', null)
      .order('category', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      const label = isOptionalSchemaError(error) ? 'schema' : 'query'
      console.error(`Shop products ${label} error:`, error)
      return { products: [], error: '商品資料暫時無法載入。' }
    }

    const products = (data ?? [])
      .map((row) => shopProductFromRow(row as ShopProductRow))
      .filter((product) => !requestedId || product.id === requestedId)
    return { products, error: null }
  } catch (error) {
    console.error('Shop products request failed:', error)
    return { products: [], error: '商品資料暫時無法載入。' }
  }
}
