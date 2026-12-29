import { NextResponse } from 'next/server'
import {
  json,
  cleanText,
  commaSeparated,
  lineSeparated,
  cleanSpecifications,
  cleanGallery,
  cleanProductVariants,
  isSafeProductMedia,
  type AdminPatchBody,
} from '@/app/api/admin/admin-shared'
import { supabaseAdmin } from '@/lib/supabase-server'
import { randomUUID } from 'node:crypto'
import { isSafePublicUrl } from '@/lib/site-content'
import { sizeStockError } from '@/lib/shop-products'

type AdminActor = { user: { id: string }; adminProfile: { id: string } }

export async function handleProductPatch(auth: AdminActor, body: AdminPatchBody): Promise<NextResponse | null> {
  if (body.action === 'delete_product') {
    const productId = cleanText(body.productId)
    if (!productId) {
      return json({ error: '缺少商品 ID。' }, { status: 400 })
    }

    const { data: currentProduct, error: currentProductError } = await supabaseAdmin!
      .from('shop_products')
      .select('id, name')
      .eq('id', productId)
      .is('deleted_at', null)
      .maybeSingle()

    if (currentProductError) {
      return json({ error: currentProductError.message || '讀取商品失敗。' }, { status: 500 })
    }
    if (!currentProduct) {
      return json({ error: '找不到商品，或商品已經刪除。' }, { status: 404 })
    }

    const { data: deletedProduct, error } = await supabaseAdmin!
      .from('shop_products')
      .update({
        active: false,
        deleted_at: new Date().toISOString(),
        deleted_by: auth.adminProfile.id,
      })
      .eq('id', productId)
      .is('deleted_at', null)
      .select('id')
      .maybeSingle()

    if (error) {
      return json({ error: error.message || '刪除商品失敗。' }, { status: 500 })
    }
    if (!deletedProduct) {
      return json({ error: '商品已被其他管理員刪除，請重新整理。' }, { status: 409 })
    }

    return json({
      product: deletedProduct,
      message: `商品「${currentProduct.name}」已刪除；既有訂單記錄與刪除紀錄仍會保留。`,
    })
  }

  if (body.action === 'update_product') {
    const sizes = [...new Set(commaSeparated(body.sizes))]
    const inventoryError = sizeStockError(body.stockBySize, sizes)
    if (inventoryError) return json({ error: inventoryError }, { status: 400 })
    const productId = cleanText(body.productId)
    const name = cleanText(body.name).slice(0, 180)
    const category = cleanText(body.category).slice(0, 100)
    const image = cleanText(body.image)
    const video = cleanText(body.video)
    const stockQuantity = Number(body.stockQuantity)
    const price = Number(body.price)
    const active = body.active === true
    const summary = cleanText(body.summary).slice(0, 500)
    const description = cleanText(body.description).slice(0, 5000)
    const externalUrl = cleanText(body.externalUrl)
    const rawGallery = Array.isArray(body.gallery) ? body.gallery : []
    const gallery = cleanGallery(rawGallery)
    const specifications = cleanSpecifications(body.specifications)
    const rawVariants = Array.isArray(body.variants) ? body.variants : []
    const variants = cleanProductVariants(rawVariants)

    if (!productId || !name || !category || !image) {
      return json({ error: '請完整填寫商品名稱、分類與主圖。' }, { status: 400 })
    }
    if (!isSafePublicUrl(image) || !isSafeProductMedia(image)) {
      return json({ error: '商品圖片網址無效。' }, { status: 400 })
    }
    if (video && (!isSafePublicUrl(video) || !isSafeProductMedia(video))) {
      return json({ error: '商品影片網址無效。' }, { status: 400 })
    }
    if (gallery.length !== rawGallery.length) {
      return json({ error: '商品詳情圖片網址無效。' }, { status: 400 })
    }
    if (externalUrl && !isSafePublicUrl(externalUrl)) {
      return json({ error: '商品官方連結網址無效。' }, { status: 400 })
    }
    if (variants.length !== rawVariants.length || rawVariants.length > 20) {
      return json({ error: '請完整填寫每一個商品款式、款式主圖與有效的詳情圖片。' }, { status: 400 })
    }

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1_000_000) {
      return json({ error: '庫存數量必須是 0 或正整數。' }, { status: 400 })
    }

    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      return json({ error: '商品售價必須是有效的新台幣整數金額。' }, { status: 400 })
    }

    const { data: product, error } = await supabaseAdmin!
      .from('shop_products')
      .update({
        name,
        category,
        stock_quantity: stockQuantity,
        ...(body.stockBySize !== undefined ? { stock_by_size: body.stockBySize } : {}),
        ...(typeof body.isPreorder === 'boolean' ? { is_preorder: body.isPreorder } : {}),
        price,
        price_label: price > 0 ? `NT$${Math.round(price / 100)}` : '洽詢售價',
        image,
        video,
        tags: commaSeparated(body.tags),
        summary,
        description,
        gallery,
        highlights: lineSeparated(body.highlights),
        specifications,
        usage_notes: lineSeparated(body.usageNotes),
        external_url: externalUrl,
        sizes,
        variants,
        active,
      })
      .eq('id', productId)
      .is('deleted_at', null)
      .select('*')
      .single()

    if (error || !product) {
      return json({ error: error?.message || '更新商品失敗。' }, { status: 500 })
    }

    return json({ product, message: '商品內容、圖片、影片、售價與庫存已更新。' })
  }

  if (body.action === 'create_product') {
    const sizes = [...new Set(commaSeparated(body.sizes))]
    const inventoryError = sizeStockError(body.stockBySize, sizes)
    if (inventoryError) return json({ error: inventoryError }, { status: 400 })
    const name = cleanText(body.name).slice(0, 180)
    const category = cleanText(body.category).slice(0, 100)
    const image = cleanText(body.image)
    const video = cleanText(body.video)
    const stockQuantity = Number(body.stockQuantity)
    const price = Number(body.price)
    const active = body.active === true
    const summary = cleanText(body.summary).slice(0, 500)
    const description = cleanText(body.description).slice(0, 5000)
    const externalUrl = cleanText(body.externalUrl)
    const rawGallery = Array.isArray(body.gallery) ? body.gallery : []
    const gallery = cleanGallery(rawGallery)
    const specifications = cleanSpecifications(body.specifications)
    const rawVariants = Array.isArray(body.variants) ? body.variants : []
    const variants = cleanProductVariants(rawVariants)

    if (!name || !category || !image) {
      return json({ error: '請填寫商品名稱、分類並上傳主圖。' }, { status: 400 })
    }
    if (!isSafePublicUrl(image) || !isSafeProductMedia(image)) {
      return json({ error: '商品圖片網址無效。' }, { status: 400 })
    }
    if (video && (!isSafePublicUrl(video) || !isSafeProductMedia(video))) {
      return json({ error: '商品影片網址無效。' }, { status: 400 })
    }
    if (gallery.length !== rawGallery.length) {
      return json({ error: '商品詳情圖片網址無效。' }, { status: 400 })
    }
    if (variants.length !== rawVariants.length || rawVariants.length > 20) {
      return json({ error: '請完整填寫每一個商品款式、款式主圖與有效的詳情圖片。' }, { status: 400 })
    }
    if (externalUrl && !isSafePublicUrl(externalUrl)) {
      return json({ error: '商品官方連結網址無效。' }, { status: 400 })
    }
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1_000_000) {
      return json({ error: '庫存數量必須是有效整數。' }, { status: 400 })
    }
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      return json({ error: '商品售價必須是有效的新台幣整數金額。' }, { status: 400 })
    }

    const { data: product, error } = await supabaseAdmin!
      .from('shop_products')
      .insert({
        id: `product-${randomUUID()}`,
        name,
        category,
        price,
        price_label: price > 0 ? `NT$${Math.round(price / 100)}` : '洽詢售價',
        image,
        video,
        rating: 5,
        reviews: 0,
        tags: commaSeparated(body.tags),
        summary,
        description,
        gallery,
        highlights: lineSeparated(body.highlights),
        specifications,
        usage_notes: lineSeparated(body.usageNotes),
        external_url: externalUrl,
        variants,
        sizes,
        stock_quantity: stockQuantity,
        stock_by_size: body.stockBySize ?? null,
        is_preorder: body.isPreorder === true,
        active,
      })
      .select('*')
      .single()

    if (error || !product) {
      return json({ error: error?.message || '新增商品失敗。' }, { status: 500 })
    }

    return json({ product, message: '商品已建立並加入商城管理。' })
  }
  return null
}
