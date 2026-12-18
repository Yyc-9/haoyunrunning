'use client'

import styles from './PaymentInfoCard.module.css'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { usesLegacyPaymentArtwork } from '@/lib/payment-display'

export type PaymentInfo = {
  bankName: string
  bankCode: string
  accountNumber: string
  qrCodeUrl: string
}

const artworkSrc = '/payment/payment-info-card.jpg'
const artworkWidth = 1284
const artworkHeight = 649

export default function PaymentInfoCard({ info }: { info: PaymentInfo }) {
  return usesLegacyPaymentArtwork(info) ? <ArtworkPaymentInfo info={info} /> : <TextPaymentInfo info={info} />
}

function paymentFields(info: PaymentInfo) {
  return [
    ['銀行機構', info.bankName],
    ['銀行代碼', info.bankCode],
    ['匯款帳號', info.accountNumber],
  ] as const
}

function usePaymentCopy() {
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState('')

  async function copyValue(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      setMessage(`${label}已複製`)
    } catch {
      setCopied('')
      setMessage('無法自動複製，請長按下方文字選取並複製。')
    }
  }

  return { message, copied, copyValue }
}

function ArtworkPaymentInfo({ info }: { info: PaymentInfo }) {
  const { message, copied, copyValue } = usePaymentCopy()

  return (
    <section className={styles.artwork} aria-label="匯款資料">
      <div className={styles.art}>
        {/* The file in public/ is the original JPEG. Widths below are 1284÷device pixel ratio so the QR is not upscaled. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artworkSrc}
          width={artworkWidth}
          height={artworkHeight}
          alt="匯款資料圖，包含 PAYMENT INFO、二維碼、銀行機構、銀行代碼、匯款帳號與底部說明。請用圖下按鈕複製文字。"
          className={styles.artImage}
          decoding="async"
        />
      </div>
      <p className={styles.hint}>圖片可左右滑動，二維碼在左側。</p>
      <div className={styles.copies}>
        {paymentFields(info).map(([label, value]) => (
          <div key={label} className={styles.copyRow}>
            <span className={styles.copyLabel}>{label}</span>
            <span className={styles.copyValue}>{value}</span>
            <button type="button" onClick={() => void copyValue(label, value)} aria-label={`複製${label}`} title={copied === label ? '已複製' : '複製'} className={styles.copyButton}>
              {copied === label ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              <span>{copied === label ? '已複製' : '複製'}</span>
            </button>
          </div>
        ))}
      </div>
      <p className="sr-only">匯款或網銀轉帳時，請勿填寫備註欄內容，以免影響款項核對。</p>
      <p role="status" aria-live="polite" className={styles.status}>{message}</p>
    </section>
  )
}

function TextPaymentInfo({ info }: { info: PaymentInfo }) {
  const { message, copied, copyValue } = usePaymentCopy()

  return (
    <section className={`payment-info-card ${styles.card}`} aria-label="匯款資料">
      <h3 className="payment-info-title">PAYMENT INFO</h3>
      <p className="payment-info-subtitle">匯款資料</p>
      <div className={`payment-info-body ${styles.body}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {info.qrCodeUrl ? <img src={info.qrCodeUrl} alt="匯款二維碼" className={`payment-info-qr ${styles.qr}`} /> : null}
        <dl className="payment-info-fields">
          {paymentFields(info).map(([label, value]) => (
            <div key={label} className="payment-info-field">
              <dt>{label}</dt>
              <dd>
                <span className="payment-info-value">{value}</span>
                <button type="button" onClick={() => void copyValue(label, value)} aria-label={`複製${label}`} className="payment-info-copy">
                  {copied === label ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{copied === label ? '已複製' : '複製'}</span>
                </button>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="payment-info-note">匯款或網銀轉帳時，<strong>請勿填寫備註欄內容</strong>，以免影響款項核對。</p>
      <p role="status" aria-live="polite" className="payment-info-status">{message}</p>
    </section>
  )
}
