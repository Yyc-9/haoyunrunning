import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function readGlobalsCss() {
  const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
  const seen = new Set<string>()

  function read(path: string): string {
    if (seen.has(path)) return ''
    seen.add(path)
    const text = readFileSync(path, 'utf8')
    return text.replace(/@import\s+['"]([^'"]+)['"]\s*;/g, (_, spec: string) => {
      const next = resolve(dirname(path), spec)
      return read(next.endsWith('.css') ? next : `${next}.css`)
    })
  }

  return read(resolve(root, 'app/globals.css'))
}
