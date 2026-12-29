import { NextResponse } from 'next/server'
import {
  json,
  cleanText,
  type AdminPatchBody,
} from '@/app/api/admin/admin-shared'
import { supabaseAdmin } from '@/lib/supabase-server'

type AdminActor = { user: { id: string }; adminProfile: { id: string } }

export async function handleOrderPatch(auth: AdminActor, body: AdminPatchBody): Promise<NextResponse | null> {
  if (body.action === 'resolve_attendance_anomaly') {
    const attendanceId = cleanText(body.attendanceId)
    const outcome = cleanText(body.outcome)
    const resolutionNote = cleanText(body.resolutionNote).slice(0, 1000)
    if (!attendanceId || !['supplement_paid', 'waived', 'reopen'].includes(outcome)) {
      return json({ error: '點名異常處理資料無效。' }, { status: 400 })
    }

    const { data: attendance, error: attendanceError } = await supabaseAdmin!
      .from('course_attendance_records')
      .select('id, enrollment_id, session_date, status')
      .eq('id', attendanceId)
      .single()
    if (attendanceError || !attendance) {
      return json({ error: attendanceError?.message || '找不到這筆點名資料。' }, { status: 404 })
    }

    const { data: enrollment, error: enrollmentError } = await supabaseAdmin!
      .from('signup_leads')
      .select('id, billing_start_session_date')
      .eq('id', attendance.enrollment_id)
      .eq('source', 'course_payment')
      .single()
    if (enrollmentError || !enrollment) {
      return json({ error: enrollmentError?.message || '找不到這筆課程報名。' }, { status: 404 })
    }
    if (attendance.status !== 'present' || !enrollment.billing_start_session_date || attendance.session_date >= enrollment.billing_start_session_date) {
      return json({ error: '這筆點名目前不構成計費起點異常。' }, { status: 409 })
    }

    if (outcome === 'reopen') {
      const { error } = await supabaseAdmin!
        .from('course_attendance_resolutions')
        .delete()
        .eq('attendance_id', attendanceId)
      if (error) return json({ error: error.message }, { status: 500 })
      return json({ message: '已重新開啟這筆計費異常。' })
    }

    const now = new Date().toISOString()
    const { error } = await supabaseAdmin!
      .from('course_attendance_resolutions')
      .upsert({
        attendance_id: attendanceId,
        enrollment_id: attendance.enrollment_id,
        outcome,
        note: resolutionNote,
        resolved_by: auth.user.id,
        resolved_at: now,
        updated_at: now,
      }, { onConflict: 'attendance_id' })
    if (error) return json({ error: error.message }, { status: 500 })

    return json({ message: outcome === 'supplement_paid' ? '已記錄補繳完成。' : '已記錄本次免除補繳。' })
  }

  if (body.action === 'delete_order') {
    const orderId = cleanText(body.orderId)
    const orderKind = cleanText(body.orderKind)

    if (!orderId || !['course', 'shop'].includes(orderKind)) {
      return json({ error: '訂單資料不完整。' }, { status: 400 })
    }

    if (orderKind === 'shop') {
      const { data: deleted, error } = await supabaseAdmin!.rpc('delete_shop_order_with_inventory', {
        p_order_id: orderId,
      })

      if (error) {
        const approved = /approved|核准/i.test(error.message)
        return json(
          { error: approved ? '已確認的商城訂單不能刪除。' : error.message || '刪除商城訂單失敗。' },
          { status: approved ? 409 : 500 }
        )
      }
      if (deleted !== true) {
        return json({ error: '找不到商城訂單。' }, { status: 404 })
      }

      return json({ message: '商城訂單已刪除；如有預留庫存，系統已自動歸還。' })
    }

    const { data: currentOrder, error: currentOrderError } = await supabaseAdmin!
      .from('signup_leads')
      .select('id, status')
      .eq('id', orderId)
      .eq('source', 'course_payment')
      .maybeSingle()

    if (currentOrderError) {
      return json({ error: currentOrderError.message }, { status: 500 })
    }
    if (!currentOrder) {
      return json({ error: '找不到課程報名訂單。' }, { status: 404 })
    }
    if (currentOrder.status === 'approved') {
      return json({ error: '已確認入帳的課程報名不能刪除。' }, { status: 409 })
    }

    const { data: cancelled, error } = await supabaseAdmin!
      .from('signup_leads')
      .update({ registration_status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('source', 'course_payment')
      .neq('status', 'approved')
      .select('id').maybeSingle()

    if (error) {
      return json({ error: error.message || '刪除課程報名失敗。' }, { status: 500 })
    }

    if (!cancelled) return json({ error: '已確認入帳的課程報名不能刪除。' }, { status: 409 })
    return json({ message: '報名已取消並釋出名額；原始報名、核帳及出席紀錄均已保留。' })
  }

  if (body.action === 'review_order') {
    const orderId = cleanText(body.orderId)
    const orderKind = cleanText(body.orderKind) || 'course'
    const requestedStatus = cleanText(body.status)
    const reviewNote = cleanText(body.reviewNote)

    if (!orderId) {
      return json({ error: '缺少訂單 ID。' }, { status: 400 })
    }

    if (orderKind === 'shop') {
      if (!['approved', 'rejected'].includes(requestedStatus)) {
        return json({ error: '商城訂單只能確認匯款入帳或標記為匯款資料需補充。' }, { status: 400 })
      }

      const finalReviewNote = reviewNote || (requestedStatus === 'approved'
        ? '已確認商城匯款入帳，請聯絡顧客安排跑班自取。'
        : '請聯絡顧客補充或重新確認匯款資料。')

      const { data: currentOrder, error: currentOrderError } = await supabaseAdmin!
        .from('shop_orders')
        .select('id, status, inventory_reserved')
        .eq('id', orderId)
        .single()

      if (currentOrderError || !currentOrder) {
        return json({ error: currentOrderError?.message || '找不到商城訂單。' }, { status: 404 })
      }

      if (requestedStatus === 'approved') {
        const { data: order, error } = await supabaseAdmin!
          .from('shop_orders')
          .update({
            status: 'approved',
            payment_method: 'bank_transfer',
            reviewed_at: new Date().toISOString(),
            review_note: finalReviewNote,
          })
          .eq('id', orderId)
          .select('*')
          .single()

        if (error || !order) {
          return json({ error: error?.message || '商城訂單更新失敗。' }, { status: 500 })
        }

        return json({ order, message: finalReviewNote })
      }

      const { data: order, error } = await supabaseAdmin!
        .from('shop_orders')
        .update({
          status: 'rejected',
          payment_method: 'bank_transfer',
          reviewed_at: new Date().toISOString(),
          review_note: finalReviewNote,
        })
        .eq('id', orderId)
        .select('*')
        .single()

      if (error || !order) {
        return json({ error: error?.message || '商城訂單更新失敗。' }, { status: 500 })
      }

      return json({ order, message: finalReviewNote })
    }

    if (requestedStatus === 'approved') {
      if (body.confirmReceipt !== true || !reviewNote || reviewNote.length > 1000) {
        return json({ error: '請先核實款項已實際入帳，並填寫 1 至 1000 字的核對依據。' }, { status: 400 })
      }
      // Use the same locked, capacity-checked transaction as finance. Never update status directly.
      const { data: order, error } = await supabaseAdmin!.rpc('approve_course_enrollment', {
        p_lead_id: orderId,
        p_review_note: `超級管理員人工確認入帳｜操作人：${auth.adminProfile.id}｜核對依據：${reviewNote}`,
      })
      if (error) {
        const full = error.message.includes('course capacity reached')
        return json({ error: full ? '本班名額已滿，未確認入帳；請先處理班級名額。' : '確認入帳未完成，請重新整理核對狀態後再試。' }, { status: full ? 409 : 400 })
      }
      return json({ order, message: '已確認課程匯款入帳，確認時間、操作人及核對依據已保存。' })
    }
    if (requestedStatus !== 'rejected') {
      return json({ error: '這裡只能將課程報名標記為「匯款資料需補充」。' }, { status: 400 })
    }

    return json({ error: '請從「補件通知與紀錄」填寫給學生的說明，內部備註不會寄給學生。' }, { status: 409 })
  }
  return null
}
