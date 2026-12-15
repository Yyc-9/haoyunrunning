'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'

export type AdminScheme = 'groups' | 'flow' | 'rail' | 'hybrid'

export type SchemeTab = {
  id: string
  label: string
  description: string
  icon: LucideIcon
  count?: number
  countHint?: string
}

export type SchemeSection = {
  title: string
  items: SchemeTab[]
}

const schemes: Array<{ id: AdminScheme; label: string; hint: string }> = [
  { id: 'groups', label: '可收合分欄', hint: '左側依功能分組，組別可收合' },
  { id: 'flow', label: '今日工作流', hint: '上方依每天要做的事切換，沒有左側目錄' },
  { id: 'hybrid', label: '混合工作台', hint: '左側保留文字目錄：今天常用的放前面，其餘收在更多' },
  { id: 'rail', label: '窄軌工作區', hint: '只留圖示軌，標題在內容區' },
]

const hybridDailyIds = ['coachDuty', 'reconciliation', 'content', 'students', 'feedback']
const hybridMoreIds = ['paymentAccounts', 'seasons', 'products', 'coachAccounts', 'accounts']
const functionAliases: Record<string, string> = {
  overview: '今日 總覽 待處理',
  coachDuty: '出勤 代班 點名 簽到 請假',
  reconciliation: '對帳 入帳 訂單 收款 銀行',
  content: '內容 文案 輪播 網站 更新',
  students: '學員 名單',
  feedback: '問題 回報',
  paymentAccounts: '收款帳戶 銀行帳戶',
  seasons: '季度 班級',
  products: '商城 商品',
  coachAccounts: '教練帳號 入職 離職',
  accounts: '權限 設定 管理員',
}

const flowJobs: Array<{ id: string; label: string; ids: string[] }> = [
  { id: 'inbox', label: '待處理', ids: ['overview', 'feedback'] },
  { id: 'people', label: '學員與教練', ids: ['students', 'coachDuty', 'coachAccounts'] },
  { id: 'money', label: '訂單與收款', ids: ['reconciliation', 'paymentAccounts'] },
  { id: 'season', label: '季度', ids: ['seasons'] },
  { id: 'shop', label: '商城', ids: ['products'] },
  { id: 'site', label: '網站', ids: ['content'] },
  { id: 'access', label: '權限', ids: ['accounts'] },
]

export function readAdminScheme(): AdminScheme {
  if (typeof window === 'undefined') return 'groups'
  const query = new URLSearchParams(window.location.search).get('layout')
  if (query === 'flow' || query === 'rail' || query === 'groups' || query === 'hybrid') return query
  const saved = window.sessionStorage.getItem('admin-preview-layout')
  if (saved === 'flow' || saved === 'rail' || saved === 'groups' || saved === 'hybrid') return saved
  return 'groups'
}

export function writeAdminScheme(scheme: AdminScheme) {
  window.sessionStorage.setItem('admin-preview-layout', scheme)
  const url = new URL(window.location.href)
  url.searchParams.set('layout', scheme)
  window.history.replaceState(null, '', url)
}

export function AdminSchemeToolbar({ scheme, onChange }: { scheme: AdminScheme; onChange: (scheme: AdminScheme) => void }) {
  return (
    <div className="admin-scheme-toolbar mb-5 rounded-2xl border border-[#092d3a]/10 bg-white p-3 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-black tracking-wide text-[#0c7887]">預覽方案 · 不會改正式站</p>
          <p className="mt-1 text-sm text-[#526a74]">{schemes.find((item) => item.id === scheme)?.hint}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="切換後台預覽方案">
          {schemes.map((item) => (
            <button key={item.id} type="button" role="radio" aria-checked={scheme === item.id} onClick={() => onChange(item.id)} className={`min-h-11 rounded-full px-4 text-sm font-bold ${scheme === item.id ? 'bg-[#092d3a] text-white' : 'bg-[#f4f7f8] text-[#092d3a]'}`}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function tabButton(tab: SchemeTab, active: boolean, onSelect: (id: string) => void, className: string, iconOnly = false) {
  const Icon = tab.icon
  return (
    <button
      key={tab.id}
      id={`admin-tab-${tab.id}`}
      type="button"
      onClick={() => onSelect(tab.id)}
      aria-current={active ? 'page' : undefined}
      aria-controls={`admin-panel-${tab.id}`}
      aria-label={tab.count && tab.countHint ? `${tab.label}，${tab.count} ${tab.countHint}` : tab.label}
      title={tab.label}
      data-active={active ? 'true' : 'false'}
      className={className}
    >
      <span className="admin-sidebar-icon" aria-hidden="true"><Icon className="h-4 w-4" /></span>
      {iconOnly ? null : <span className="whitespace-nowrap">{tab.label}</span>}
      {!iconOnly && tab.count ? <span className="admin-sidebar-count">{tab.count}<span className="admin-sidebar-count-label">{tab.countHint}</span></span> : null}
      {iconOnly && tab.count ? <span className="admin-rail-dot" aria-hidden="true" /> : null}
    </button>
  )
}

export function AdminFunctionSearch({ tabs, onSelect }: { tabs: SchemeTab[]; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const text = query.trim().toLowerCase()
  const matches = text ? tabs.filter((tab) => `${tab.label} ${tab.description} ${functionAliases[tab.id] ?? ''}`.toLowerCase().includes(text)).slice(0, 8) : []
  return (
    <div className="relative min-w-[16rem] flex-1">
      <label className="block text-xs font-bold text-[#526a74]">尋找功能<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="例如點名、對帳、內容" className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm font-semibold text-[#092d3a]" /></label>
      {text ? (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-black/10 bg-white shadow-lg">
          {matches.length ? matches.map((tab) => (
            <button key={tab.id} type="button" className="flex min-h-11 w-full items-center px-3 text-left text-sm font-bold text-[#092d3a] hover:bg-[#f4f7f8]" onClick={() => { onSelect(tab.id); setQuery('') }}>{tab.label}</button>
          )) : <p className="px-3 py-3 text-sm text-[#526a74]">沒有這個功能名稱。左側目錄仍可直接進入。</p>}
        </div>
      ) : null}
    </div>
  )
}

export function AdminHybridHome({ pendingOrders, anomalies, unread, onSelect }: { pendingOrders: number; anomalies: number; unread: number; onSelect: (id: string) => void }) {
  const pending = [
    ['待核對入帳', pendingOrders, '筆', 'reconciliation'],
    ['出勤異常', anomalies, '筆', 'coachDuty'],
    ['未讀回報', unread, '則', 'feedback'],
  ] as const
  const shortcuts = [
    ['點名', '打開出勤與代班', 'coachDuty'],
    ['對帳', '打開銀行對帳', 'reconciliation'],
    ['內容更新', '打開內容中心', 'content'],
  ] as const
  return (
    <div className="space-y-6">
      <section aria-label="待處理" className="rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="text-lg font-black text-[#092d3a]">待處理</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {pending.map(([label, count, unit, id]) => (
            <button key={id} type="button" onClick={() => onSelect(id)} className="min-h-24 rounded-2xl bg-[#f4f7f8] p-4 text-left">
              <span className="text-sm font-bold text-[#526a74]">{label}</span>
              <strong className="mt-2 block text-3xl font-black tabular-nums text-[#092d3a]">{count}<span className="ml-1 text-sm font-bold">{unit}</span></strong>
            </button>
          ))}
        </div>
      </section>
      <section aria-label="今天的工作">
        <h2 className="text-lg font-black text-[#092d3a]">今天可以做</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {shortcuts.map(([label, detail, id]) => (
            <button key={label} type="button" onClick={() => onSelect(id)} className="min-h-24 rounded-2xl border border-black/10 bg-white p-4 text-left">
              <span className="block text-base font-black text-[#092d3a]">{label}</span>
              <span className="mt-2 block text-sm text-[#526a74]">{detail}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function AdminLayoutSchemes({
  scheme,
  sections,
  activeId,
  onSelect,
  adminName,
  adminEmail,
  recentIds = [],
}: {
  scheme: AdminScheme
  sections: SchemeSection[]
  activeId: string
  onSelect: (id: string) => void
  adminName?: string
  adminEmail?: string
  recentIds?: string[]
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [moreOpen, setMoreOpen] = useState(false)
  const tabs = sections.flatMap((section) => section.items)
  const activeJob = flowJobs.find((job) => job.ids.includes(activeId)) ?? flowJobs[0]
  const jobTabs = tabs.filter((tab) => activeJob.ids.includes(tab.id))

  useEffect(() => {
    setOpen((current) => {
      const next = { ...current }
      for (const section of sections) {
        if (section.items.some((item) => item.id === activeId)) next[section.title] = true
      }
      return next
    })
    if (hybridMoreIds.includes(activeId)) setMoreOpen(true)
  }, [activeId, sections])

  if (scheme === 'hybrid') {
    const byId = new Map(tabs.map((tab) => [tab.id, tab]))
    const daily = hybridDailyIds.map((id) => byId.get(id)).filter((tab): tab is SchemeTab => Boolean(tab))
    const more = hybridMoreIds.map((id) => byId.get(id)).filter((tab): tab is SchemeTab => Boolean(tab))
    const recent = recentIds.map((id) => byId.get(id)).filter((tab): tab is SchemeTab => Boolean(tab)).slice(0, 3)
    const itemClass = (id: string) => `admin-sidebar-tab inline-flex min-h-12 w-full items-center justify-start gap-2 rounded-xl px-4 py-3 text-sm font-bold ${id === activeId ? 'bg-black text-white' : ''}`
    return (
      <nav aria-label="混合工作台" className="admin-dashboard-sidebar mb-8 lg:sticky lg:top-6 lg:mb-0">
        <div className="admin-sidebar-panel min-w-0 rounded-2xl p-2">
          <div className="admin-sidebar-identity">
            <div className="flex items-center gap-2 text-xs font-bold text-white/70"><span className="admin-live-dot" aria-hidden="true" />正式資料已連線</div>
            <button type="button" onClick={() => onSelect('overview')} className="mt-3 text-left text-lg font-black text-white" aria-current={activeId === 'overview' ? 'page' : undefined}>今日</button>
            <p className="mt-1 truncate text-xs text-white/55">{adminName || '管理員後台'}</p>
          </div>
          <div className="admin-sidebar-tabs flex flex-col gap-1">
            {recent.length ? (
              <div>
                <p className="admin-sidebar-group">最近使用</p>
                {recent.map((tab) => tabButton(tab, tab.id === activeId, onSelect, itemClass(tab.id)))}
              </div>
            ) : null}
            <p className="admin-sidebar-group">每天</p>
            {daily.map((tab) => tabButton(tab, tab.id === activeId, onSelect, itemClass(tab.id)))}
            <button type="button" className="admin-sidebar-group flex w-full items-center justify-between text-left" aria-expanded={moreOpen} onClick={() => setMoreOpen((current) => !current)}>
              <span>更多</span>
              <span aria-hidden="true">{moreOpen ? '－' : '＋'}</span>
            </button>
            {moreOpen ? more.map((tab) => tabButton(tab, tab.id === activeId, onSelect, itemClass(tab.id))) : null}
          </div>
          <div className="admin-sidebar-footer">
            <p className="text-xs font-bold text-white/55">超級管理員</p>
            <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-xs font-bold text-white/80 underline-offset-2 hover:underline">返回首頁</Link>
          </div>
        </div>
      </nav>
    )
  }

  if (scheme === 'flow') {
    return (
      <nav aria-label="今日工作流" className="admin-flow-nav admin-dashboard-sidebar">
        <div className="rounded-2xl border border-black/10 bg-white p-3">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="工作流程">
            {flowJobs.map((job) => {
              const active = job.id === activeJob.id
              const count = tabs.filter((tab) => job.ids.includes(tab.id)).reduce((sum, tab) => sum + (tab.count ?? 0), 0)
              return (
                <button key={job.id} type="button" role="tab" aria-selected={active} onClick={() => onSelect(job.ids[0])} className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold ${active ? 'bg-[#092d3a] text-white' : 'bg-[#f4f7f8] text-[#092d3a]'}`}>
                  {job.label}
                  {count > 0 ? <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-white/15' : 'bg-[#e8a72f] text-[#302008]'}`}>{count}</span> : null}
                </button>
              )
            })}
          </div>
          {jobTabs.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-black/10 pt-3">
              {jobTabs.map((tab) => tabButton(tab, tab.id === activeId, onSelect, `inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold ${tab.id === activeId ? 'bg-[#e7f6f8] text-[#092d3a]' : 'text-[#526a74]'}`))}
            </div>
          ) : null}
        </div>
      </nav>
    )
  }

  if (scheme === 'rail') {
    return (
      <nav aria-label="後台圖示軌" className="admin-dashboard-sidebar">
        <div className="admin-rail-panel flex flex-col items-center gap-1 rounded-2xl bg-[#092d3a] p-2">
          {tabs.map((tab) => tabButton(tab, tab.id === activeId, onSelect, `admin-rail-button relative inline-flex h-12 w-12 items-center justify-center rounded-xl ${tab.id === activeId ? 'bg-white text-[#092d3a]' : 'text-white/80'}`, true))}
          <Link href="/" className="mt-3 inline-flex h-11 w-11 items-center justify-center rounded-xl text-xs font-bold text-white/80" aria-label="返回首頁">首頁</Link>
        </div>
      </nav>
    )
  }

  return (
    <nav aria-label="管理員後台導航" className="admin-dashboard-sidebar mb-8 lg:sticky lg:top-6 lg:mb-0">
      <div className="admin-sidebar-panel min-w-0 rounded-2xl p-2">
        <div className="admin-sidebar-identity">
          <div className="flex items-center gap-2 text-xs font-bold text-white/70"><span className="admin-live-dot" aria-hidden="true" />正式資料已連線</div>
          <p className="mt-3 text-lg font-black text-white">管理員後台</p>
          <p className="mt-1 truncate text-xs text-white/55">{adminName || adminEmail}</p>
        </div>
        <div className="admin-sidebar-tabs flex flex-col gap-1">
          {sections.map((section) => {
            const expanded = open[section.title] !== false
            return (
              <div key={section.title}>
                <button type="button" className="admin-sidebar-group flex w-full items-center justify-between text-left" aria-expanded={expanded} onClick={() => setOpen((current) => ({ ...current, [section.title]: !expanded }))}>
                  <span>{section.title}</span>
                  <span aria-hidden="true">{expanded ? '－' : '＋'}</span>
                </button>
                {expanded ? section.items.map((tab) => tabButton(tab, tab.id === activeId, onSelect, `admin-sidebar-tab inline-flex min-h-12 w-full items-center justify-start gap-2 rounded-xl px-4 py-3 text-sm font-bold ${tab.id === activeId ? 'bg-black text-white' : ''}`)) : null}
              </div>
            )
          })}
        </div>
        <div className="admin-sidebar-footer">
          <p className="text-xs font-bold text-white/55">超級管理員</p>
          <p className="mt-1 truncate text-xs text-white/80">{adminEmail}</p>
          <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-xs font-bold text-white/80 underline-offset-2 hover:underline">返回首頁</Link>
        </div>
      </div>
    </nav>
  )
}
