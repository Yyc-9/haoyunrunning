import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')

const adminContentManagerFiles = [
  'components/admin/AdminContentManager.tsx',
  'components/admin/AdminContentManagerView.tsx',
  'components/admin/admin-content-fields.tsx',
]

export function readAdminContentManagerSource() {
  return adminContentManagerFiles.map((file) => readFileSync(resolve(root, file), 'utf8')).join('\n')
}
