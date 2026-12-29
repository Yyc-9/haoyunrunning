import { NextResponse, type NextRequest } from 'next/server'
import {
  PREVIEW_ACCESS_COOKIE,
  PREVIEW_LOCKED_PATH,
  previewRoutesRequireAdmin,
  verifyPreviewAccessCookie,
} from '@/lib/preview-access'

export async function middleware(request: NextRequest) {
  if (!previewRoutesRequireAdmin()) return NextResponse.next()

  const { pathname } = request.nextUrl
  if (pathname === PREVIEW_LOCKED_PATH || pathname.startsWith(`${PREVIEW_LOCKED_PATH}/`)) {
    return NextResponse.next()
  }

  const allowed = await verifyPreviewAccessCookie(request.cookies.get(PREVIEW_ACCESS_COOKIE)?.value)
  if (allowed) return NextResponse.next()

  const locked = request.nextUrl.clone()
  locked.pathname = PREVIEW_LOCKED_PATH
  locked.search = ''
  locked.searchParams.set('next', pathname)
  return NextResponse.redirect(locked)
}

export const config = {
  matcher: ['/preview/:path*'],
}
