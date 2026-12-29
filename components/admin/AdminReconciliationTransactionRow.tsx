'use client'

import { useEffect, useState } from 'react'
import { Check, CheckCircle2, Loader2 } from 'lucide-react'
import { useLanguage } from '@/app/language-context'
import {
  formatDate,
  formatMoney,
  statusMeta,
  type BankTransaction,
  type Candidate,
} from './admin-reconciliation-shared'

export function TransactionRow({
  transaction,
  candidates,
  busy,
  onAction,
  desktop = false,
  readOnly = false,
}: {
  transaction: BankTransaction
  candidates: Candidate[]
  busy: string
  onAction: (id: string, body: Record<string, unknown>) => Promise<boolean>
  desktop?: boolean
  readOnly?: boolean
}) {
  const { language } = useLanguage()
  const selected = candidates.find((candidate) => candidate.selected)
  const canConfirm = ['matched', 'already_confirmed', 'manual_match'].includes(transaction.match_status) && Boolean(selected)
  const complete = ['confirmed', 'ignored', 'duplicate'].includes(transaction.match_status)
  const status = statusMeta[transaction.match_status]
  const [confirmOpen, setConfirmOpen] = useState(false)
  const rowBusy = busy.endsWith(transaction.id)

  useEffect(() => {
    setConfirmOpen(false)
  }, [selected?.id, transaction.id, transaction.match_status])

  async function confirmTransaction() {
    const saved = await onAction('confirm-' + transaction.id, {
      action: 'confirm',
      transactionId: transaction.id,
    })
    if (saved) setConfirmOpen(false)
  }

  const candidatePicker = candidates.length > 0 ? (
    <select
      value={selected?.id ?? ''}
      disabled={readOnly || complete || rowBusy}
      onChange={(event) => {
        if (event.target.value) {
          onAction(`select-${transaction.id}`, {
            action: 'select_candidate',
            transactionId: transaction.id,
            candidateId: event.target.value,
          })
        }
      }}
      className="apple-input min-w-0 py-2 text-xs disabled:opacity-60"
      aria-label={language === 'en' ? `Select the matching order for row ${transaction.row_number}` : `選擇第 ${transaction.row_number} 列的對應訂單`}
    >
      <option value="">選擇對應訂單</option>
      {candidates.map((candidate) => (
        <option key={candidate.id} value={candidate.id}>
          {candidate.customer_name} · {formatMoney(candidate.expected_amount)} · {candidate.order_kind === 'course' ? candidate.order_label : candidate.order_number}
        </option>
      ))}
    </select>
  ) : <span className="text-xs text-apple-gray-400">沒有後五碼相同的訂單</span>

  const actions = readOnly ? <span className="text-xs text-apple-gray-500">僅供查閱</span> : !complete ? (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={!canConfirm || rowBusy}
        onClick={() => setConfirmOpen(true)}
        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-black px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-35"
      >
        {busy === `confirm-${transaction.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        確認入帳
      </button>
      <button
        type="button"
        disabled={rowBusy}
        onClick={() => onAction(`ignore-${transaction.id}`, {
          action: 'ignore',
          transactionId: transaction.id,
          reason: '財務人工判定不需列入本次收款對帳。',
        })}
        className="min-h-11 rounded-xl border border-black/10 px-3 py-2 text-xs font-bold text-apple-gray-600 disabled:opacity-40"
      >
        略過
      </button>
    </div>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
      {transaction.match_status === 'confirmed' ? <CheckCircle2 className="h-4 w-4" /> : null}
      {status.label}
    </span>
  )

  const confirmation = !readOnly && confirmOpen && !complete ? (
    <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-black text-amber-900">請再次確認入帳</p>
      <div className="mt-2 grid gap-1 text-xs leading-5 text-amber-900">
        <p>學員／買家：{selected?.customer_name || transaction.source_name || '未提供'}</p>
        <p>課程／商品訂單：{selected?.order_label || selected?.order_number || '尚未選擇對應訂單'}</p>
        <p>回報金額：{selected ? formatMoney(selected.expected_amount) : '未提供'} · 銀行實際入帳：{formatMoney(transaction.amount)}</p>
        <p>轉出後五碼：{transaction.source_last_five || '未提供'} · 入帳時間：{transaction.transaction_date ? formatDate(transaction.transaction_date, true, language) : transaction.transaction_time || '未提供'}</p>
      </div>
      <p className="mt-2 rounded-xl bg-white/70 p-2 text-xs leading-5 text-amber-800">{transaction.match_reason || '請確認金額、後五碼與訂單資料一致。'}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="min-h-11 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-xs font-bold" onClick={() => setConfirmOpen(false)}>再檢查</button>
        <button type="button" className="min-h-11 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-40" disabled={rowBusy} onClick={() => void confirmTransaction()}>第二步：確認入帳</button>
      </div>
    </div>
  ) : null

  if (desktop) {
    return (
      <>
      <tr>
        <td className="px-4 py-4 align-top">
          <p className="font-bold text-apple-gray-900">{transaction.transaction_date ? formatDate(transaction.transaction_date, false, language) : (language === 'en' ? `File row ${transaction.row_number}` : `檔案第 ${transaction.row_number} 列`)}</p>
          <p className="mt-1 truncate text-xs text-apple-gray-400" title={transaction.bank_reference}>{transaction.bank_reference || (language === 'en' ? `Row ${transaction.row_number}` : `第 ${transaction.row_number} 列`)}</p>
        </td>
        <td className="px-4 py-4 align-top">
          <p className="font-black text-apple-gray-900">{formatMoney(transaction.amount)}</p>
          <p className="mt-1 text-xs text-apple-gray-400">{transaction.direction === 'credit' ? '收入' : '支出'}</p>
        </td>
        <td className="px-4 py-4 align-top">
          <p className="truncate font-bold text-apple-gray-800" title={transaction.source_name}>{transaction.source_name || '未提供戶名'}</p>
          <p className="mt-1 text-xs text-apple-gray-500">後五碼 {transaction.source_last_five || '—'}</p>
        </td>
        <td className="px-4 py-4 align-top">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${status.tone}`}>{status.label}</span>
          <p className="mt-2 text-xs leading-5 text-apple-gray-500">{transaction.match_reason}</p>
        </td>
        <td className="px-4 py-4 align-top">{candidatePicker}</td>
        <td className="px-4 py-4 align-top">{actions}</td>
      </tr>
      {confirmation ? (
        <tr>
          <td colSpan={6} className="px-4 pb-4">
            <div className="max-w-3xl">{confirmation}</div>
          </td>
        </tr>
      ) : null}
      </>
    )
  }

  return (
    <article className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-apple-gray-400">{transaction.transaction_date ? formatDate(transaction.transaction_date, false, language) : (language === 'en' ? `File row ${transaction.row_number}` : `檔案第 ${transaction.row_number} 列`)}</p>
          <p className="mt-1 text-xl font-black text-apple-gray-900">{formatMoney(transaction.amount)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${status.tone}`}>{status.label}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-apple-gray-50 p-3 text-xs">
        <div>
          <p className="font-bold text-apple-gray-400">匯款人</p>
          <p className="mt-1 break-words font-bold text-apple-gray-800">{transaction.source_name || '未提供'}</p>
        </div>
        <div>
          <p className="font-bold text-apple-gray-400">後五碼</p>
          <p className="mt-1 font-mono font-black text-apple-gray-800">{transaction.source_last_five || '—'}</p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-apple-gray-500">{transaction.match_reason}</p>
      <div className="mt-3">{candidatePicker}</div>
      <div className="mt-3">{actions}{confirmation}</div>
    </article>
  )
}
