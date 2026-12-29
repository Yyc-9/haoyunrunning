import { loadPublicShopProducts } from '@/lib/shop-products-server'
import ShopCatalogClient from './ShopCatalogClient'

export default async function ShopPage() {
  const { products, error } = await loadPublicShopProducts()
  return <ShopCatalogClient initialProducts={products} initialError={error ?? ''} />
}
