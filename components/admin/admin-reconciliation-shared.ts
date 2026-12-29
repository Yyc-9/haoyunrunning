import { supabase } from '@/lib/supabase'
import type { FinanceRosterRow } from './FinanceSeasonRoster'

export type PaymentAccount = {
  id: string
  label: string
  bank_name: string
  account_number: string
  active: boolean
}

export type ColumnMapping = {
  date: number | null
  time: number | null
  amount: number | null
  lastFive: number | null
  sourceName: number | null
  reference: number | null
  note: number | null
  direction: number | null
}

export type FilePreview = {
  fileName: string
  fileSize: number
  fileSha256: string
  sheetName: string
  sheetNames: string[]
  headerRow: number
  rowCount: number
  columns: Array<{ index: number; header: string; samples: string[] }>
  suggestedMapping: ColumnMapping
}

export type ReconciliationBatch = {
  id: string
  file_name: string
  bank_account_label: string
  imported_count: number
  duplicate_count: number
  status: 'processed' | 'partially_confirmed' | 'confirmed'
  summary: {
    statusCounts?: Record<string, number>
    skippedRows?: Array<{ rowNumber: number; reason: string }>
  }
  uploaded_at: string
}

export type BankTransaction = {
  id: string
  batch_id: string
  row_number: number
  transaction_date: string | null
  transaction_time: string
  amount: number
  direction: 'credit' | 'debit'
  source_last_five: string
  source_name: string
  bank_reference: string
  note: string
  match_status: MatchStatus
  match_reason: string
  candidate_count: number
  confirmed_at: string | null
}

export type MatchStatus =
  | 'matched'
  | 'ambiguous'
  | 'amount_mismatch'
  | 'unmatched'
  | 'already_confirmed'
  | 'manual_match'
  | 'duplicate'
  | 'ignored'
  | 'confirmed'

export type Candidate = {
  id: string
  transaction_id: string
  order_kind: 'course' | 'shop'
  order_id: string
  order_number: string
  customer_name: string
  order_label: string
  expected_amount: number
  transfer_last_five: string
  order_status: string
  match_quality: 'exact' | 'last_five_only'
  selected: boolean
}

export type ReconciliationPayload = {
  seasons: Array<{ id: string; name: string; status: string }>
  selectedSeasonId: string
  roster: FinanceRosterRow[]
  paymentAccounts: PaymentAccount[]
  batches: ReconciliationBatch[]
  selectedBatchId: string
  transactions: BankTransaction[]
  candidates: Candidate[]
  financeTokenExpiresAt?: string
}

export type AccessStatus = {
  readOnly?: boolean
  configured: boolean
  canManagePassword: boolean
  lockedUntil: string | null
  passwordRequirements: string
}

export const statusMeta: Record<MatchStatus, { label: string; tone: string }> = {
  matched: { label: '唯一相符', tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  ambiguous: { label: '多筆待選', tone: 'bg-amber-50 text-amber-700 ring-amber-200' },
  amount_mismatch: { label: '金額不同', tone: 'bg-orange-50 text-orange-700 ring-orange-200' },
  unmatched: { label: '找不到訂單', tone: 'bg-red-50 text-red-700 ring-red-200' },
  already_confirmed: { label: '已確認待補登', tone: 'bg-blue-50 text-blue-700 ring-blue-200' },
  manual_match: { label: '人工已選', tone: 'bg-violet-50 text-violet-700 ring-violet-200' },
  duplicate: { label: '重複交易', tone: 'bg-apple-gray-100 text-apple-gray-600 ring-black/10' },
  ignored: { label: '不需對帳', tone: 'bg-apple-gray-100 text-apple-gray-500 ring-black/10' },
  confirmed: { label: '對帳完成', tone: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
}

export const mappingFields: Array<{ key: keyof ColumnMapping; label: string; required?: boolean }> = [
  { key: 'amount', label: '入帳金額', required: true },
  { key: 'lastFive', label: '匯款帳號／後五碼', required: true },
  { key: 'date', label: '交易日期' },
  { key: 'time', label: '交易時間' },
  { key: 'sourceName', label: '匯款人' },
  { key: 'reference', label: '交易序號' },
  { key: 'note', label: '摘要' },
  { key: 'direction', label: '收支方向' },
]

export function formatMoney(value: number) {
  return new Intl.NumberFormat('zh-TW', {
    style: 'currency',
    currency: 'TWD',
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatDate(value: string | null | undefined, includeTime = true, language = 'zh-TW') {
  if (!value) return '未提供'
  return new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(value))
}

export async function getAdminToken() {
  if (!supabase) return ''
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? ''
}

