import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')

const adminApiFiles = [
  'app/api/admin/admin-shared.ts',
  'app/api/admin/admin-dashboard.ts',
  'app/api/admin/route.ts',
  'app/api/admin/admin-patch-seasons.ts',
  'app/api/admin/admin-patch-coaches.ts',
  'app/api/admin/admin-patch-orders.ts',
  'app/api/admin/admin-patch-products.ts',
  'app/api/admin/admin-patch-content.ts',
  'app/api/admin/admin-patch-payment-accounts.ts',
]

export function readAdminApiSource() {
  return adminApiFiles.map((file) => readFileSync(resolve(root, file), 'utf8')).join('\n')
}

export { adminApiFiles }
