import { NextRequest } from 'next/server'
import { archivedSeasonResponse } from '@/lib/season-write-guard'
import { getAdminOverview, getAdminDashboard } from '@/app/api/admin/admin-dashboard'
import { json, requireAdmin, type AdminPatchBody } from '@/app/api/admin/admin-shared'
import { handleSeasonPatch } from '@/app/api/admin/admin-patch-seasons'
import { handleCoachPatch } from '@/app/api/admin/admin-patch-coaches'
import { handleOrderPatch } from '@/app/api/admin/admin-patch-orders'
import { handleProductPatch } from '@/app/api/admin/admin-patch-products'
import { handleContentPatch } from '@/app/api/admin/admin-patch-content'
import { handlePaymentAccountPatch } from '@/app/api/admin/admin-patch-payment-accounts'

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get('scope') === 'overview') return getAdminOverview(request)
  return getAdminDashboard(request)
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (auth.error) return auth.error

  const body = (await request.json().catch(() => ({}))) as AdminPatchBody

  if (body.action === 'restore_course_season') {
    return json({ error: '季度已永久封存，不再提供解除封存。' }, { status: 409 })
  }

  const archiveError = await archivedSeasonResponse({
    seasonId: 'seasonId' in body ? body.seasonId : undefined,
    enrollmentId: 'orderId' in body && body.orderKind !== 'shop' ? body.orderId : undefined,
    attendanceId: 'attendanceId' in body ? body.attendanceId : undefined,
  })
  if (archiveError) return archiveError

  return (await handleSeasonPatch(auth, body))
    ?? (await handleCoachPatch(auth, body))
    ?? (await handleOrderPatch(auth, body))
    ?? (await handleProductPatch(auth, body))
    ?? (await handleContentPatch(auth, body))
    ?? (await handlePaymentAccountPatch(auth, body))
    ?? (body.action === 'bind_student'
      ? json({ error: '正式教練關聯由已入帳班級自動產生；請在季度管理調整班級任課教練。' }, { status: 410 })
      : body.action === 'unbind_student'
        ? json({ error: '請依實際報名、退費或班級設定調整正式資格，不能單獨解除教練關聯。' }, { status: 410 })
        : json({ error: '未知的管理員操作。' }, { status: 400 }))
}
