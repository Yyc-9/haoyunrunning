import Link from 'next/link'
import { ArrowRight, CalendarCheck2, ClipboardList, LayoutDashboard, UsersRound } from 'lucide-react'

const entries = [
  { href: '/coach', icon: LayoutDashboard, title: '今日工作台', description: '先看今天有沒有你要上的課、要不要簽到或回覆代班。' },
  { href: '/coach/attendance', icon: CalendarCheck2, title: '課程點名', description: '直接進入目前招生季度。草稿與已封存季度不會被當成預設。' },
  { href: '/coach/students', icon: UsersRound, title: '學員列表', description: '只列出指派給你的班級與學員聯絡資料。超級管理員可查看全部班級。' },
  { href: '/coach/signups', icon: ClipboardList, title: '緊急聯絡人', description: '查出勤當下要打的電話。窄螢幕以通話按鈕為主。' },
]

export default function CoachStudentHandoff({ name }: { name: string }) {
  return (
    <div className="min-h-screen bg-apple-gray-50 pb-16 pt-24">
      <section className="px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-black text-apple-blue">學員看板</p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-black sm:text-5xl">{name}，這裡是學員看板。</h1>
          <p className="mt-4 text-base leading-7 text-apple-gray-600 sm:text-lg">
            這個網址給學員看課表與訓練回饋。你的帳號是教練或管理員，而且目前沒有招生中或進行中季度的學員資格，所以這裡不列出課程。課堂工作請從下面進入。
          </p>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {entries.map((entry) => {
              const Icon = entry.icon
              return (
                <Link key={entry.href} href={entry.href} className="flex min-h-[4.5rem] items-center gap-4 rounded-2xl border border-black/10 bg-white p-4 shadow-sm hover:border-black/30 md:block md:p-5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-white md:mb-4">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3 text-lg font-black text-black">
                      {entry.title}
                      <ArrowRight className="h-4 w-4 shrink-0 md:hidden" aria-hidden="true" />
                    </span>
                    <span className="mt-1 block text-sm leading-6 text-apple-gray-600">{entry.description}</span>
                  </span>
                </Link>
              )
            })}
          </div>
          <p className="mt-6 text-sm leading-6 text-apple-gray-500">若你之後以這個信箱完成招生中的課程報名，學員課表會回到這個頁面，並在上方保留進入教練工作台的入口。</p>
        </div>
      </section>
    </div>
  )
}
