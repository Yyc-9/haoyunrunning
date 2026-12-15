'use client'

import Image from 'next/image'

type Props = {
  placement: string
  label: string
  src?: string
  alt: string
  requirements: string
  status: string
  shape?: 'wide' | 'square' | 'circle'
  objectPosition?: string
  preview?: React.ReactNode
  busy?: boolean
  onRemove?: () => void
  children: React.ReactNode
}

export default function AdminImageSlot({ placement, label, src, alt, requirements, status, shape = 'wide', objectPosition, preview, busy = false, onRemove, children }: Props) {
  const frame = shape === 'wide' ? 'aspect-video w-full max-w-xs' : shape === 'circle' ? 'h-28 w-28 rounded-full' : 'h-28 w-28'
  return (
    <article className="admin-image-slot grid gap-4 border-b border-black/10 py-5 first:pt-0 last:border-0 last:pb-0 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:items-center">
      <div className={`relative overflow-hidden bg-[#e7eef1] ${frame}`}>
        {preview ?? (src ? <Image src={src} alt={alt} fill sizes="256px" className="object-cover" style={objectPosition ? { objectPosition } : undefined} /> : <p className="absolute inset-0 flex items-center justify-center px-3 text-center text-sm font-bold text-[#526a74]">尚未設定</p>)}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#0c7887]">出現位置 · {placement}</p>
        <h3 className="mt-1 text-base font-black text-[#092d3a]">{label}</h3>
        <p className="mt-2 text-sm leading-6 text-[#526a74]">{requirements}</p>
        <p className="mt-1 text-sm font-semibold leading-6 text-[#092d3a]">{status}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {children}
          {src && onRemove ? <button type="button" disabled={busy} onClick={onRemove} className="inline-flex min-h-11 items-center rounded-lg border border-[#e7b4ae] px-3 text-sm font-bold text-[#9f281d] disabled:opacity-40">移除此圖</button> : null}
        </div>
      </div>
    </article>
  )
}
