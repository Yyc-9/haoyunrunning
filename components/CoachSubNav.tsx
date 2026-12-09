'use client'

import Link from 'next/link'
import { useLanguage } from '@/app/language-context'
import { usePathname } from 'next/navigation'
import { CalendarCheck2, ClipboardList, LayoutDashboard, UsersRound } from 'lucide-react'

const coachNavItems = [
  { href: '/coach', label: '工作台', icon: LayoutDashboard },
  { href: '/coach/attendance', label: '課程點名', icon: CalendarCheck2 },
  { href: '/coach/students', label: '學員列表', icon: UsersRound },
  { href: '/coach/signups', label: '緊急聯絡人', icon: ClipboardList },
]

function isActivePath(pathname: string, href: string) {
  if (href === '/coach') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function CoachSubNav() {
  const pathname = usePathname()
  const { language } = useLanguage()

  const englishLabels: Record<string, string> = {
    '/coach': 'Today',
    '/coach/attendance': 'Attendance',
    '/coach/students': 'Students',
    '/coach/signups': 'Emergency contacts',
  }

  return (
    <>
      <nav aria-label="教練端內部導航" className="mb-5 hidden md:block">
        <div className="flex gap-1.5 rounded-lg bg-white p-1.5 shadow-sm ring-1 ring-black/10">
          {coachNavItems.map((item) => {
            const active = isActivePath(pathname, item.href)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition-colors ${
                  active ? 'bg-black text-white' : 'text-apple-gray-600 hover:bg-apple-gray-100 hover:text-apple-gray-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {language === 'en' ? englishLabels[item.href] : item.label}
              </Link>
            )
          })}
        </div>
      </nav>
      <nav aria-label="教練端內部導航" className="fixed inset-x-0 bottom-0 z-[60] border-t border-black/10 bg-white/95 backdrop-blur md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="grid grid-cols-4">
          {coachNavItems.map((item) => {
            const active = isActivePath(pathname, item.href)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-black ${active ? 'text-black' : 'text-apple-gray-500'}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {language === 'en' ? englishLabels[item.href] : item.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
