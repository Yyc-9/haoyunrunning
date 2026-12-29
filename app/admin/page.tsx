import AdminDashboardClient from './AdminDashboardClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '管理員後台 - 好運跑班',
  description: '集中管理好運跑班網站內容、課程、商品、訂單、學員與收款資料。',
}

export default async function AdminPage() {
  if (process.env.NODE_ENV === 'development' && process.env.LOCAL_PRODUCT_PREVIEW === '1') {
    const { default: ProductWorkspacePreview } = await import('./ProductWorkspacePreview')
    return <ProductWorkspacePreview />
  }
  return <AdminDashboardClient />
}
