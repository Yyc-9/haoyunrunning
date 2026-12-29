export const PREVIEW_ACCESS_COOKIE = 'hy_preview_admin'
export const PREVIEW_ACCESS_MAX_AGE_SECONDS = 8 * 60 * 60
export const PREVIEW_LOCKED_PATH = '/preview/locked'

export function previewRoutesRequireAdmin(vercelEnv = process.env.VERCEL_ENV) {
  return vercelEnv === 'production'
}

export function previewAccessSigningSecret() {
  return (
    process.env.ORDER_ACCESS_SECRET?.trim()
    || process.env.SUPABASE_SECRET_KEY?.trim()
    || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    || ''
  )
}

export function safePreviewNextPath(value: string | null | undefined) {
  if (!value) return '/'
  if (!value.startsWith('/preview/') || value.startsWith('//') || value.includes('\\') || value.includes('://')) return '/'
  if (value === PREVIEW_LOCKED_PATH || value.startsWith(`${PREVIEW_LOCKED_PATH}/`) || value.startsWith(`${PREVIEW_LOCKED_PATH}?`)) return '/'
  return value
}

function toBase64Url(bytes: ArrayBuffer) {
  const binary = String.fromCharCode(...new Uint8Array(bytes))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function signaturesMatch(left: string, right: string) {
  if (left.length !== right.length) return false
  let mismatch = 0
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return mismatch === 0
}

async function hmacSign(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return toBase64Url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)))
}

export async function createPreviewAccessCookie(userId: string, now = Date.now()) {
  const secret = previewAccessSigningSecret()
  if (!secret || !userId) return ''
  const exp = Math.floor(now / 1000) + PREVIEW_ACCESS_MAX_AGE_SECONDS
  const payload = `${exp}.${userId}`
  return `${payload}.${await hmacSign(secret, payload)}`
}

export async function verifyPreviewAccessCookie(token: string | undefined, now = Date.now()) {
  const secret = previewAccessSigningSecret()
  if (!secret || !token) return false
  const [expText, userId, signature, ...extra] = token.split('.')
  if (!expText || !userId || !signature || extra.length > 0) return false
  const exp = Number(expText)
  if (!Number.isInteger(exp) || exp * 1000 <= now) return false
  const expected = await hmacSign(secret, `${expText}.${userId}`)
  return signaturesMatch(expected, signature)
}
