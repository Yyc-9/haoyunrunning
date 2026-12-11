import type { PrivateClassView } from '@/lib/yyc-private-classes'

function ClassCard({ label, seasonName, courseName }: { label: string; seasonName: string; courseName: string }) {
  return (
    <article className="rounded-2xl border border-black/10 bg-white p-4">
      <p className="text-xs font-black text-apple-blue">{label}</p>
      <h3 className="mt-2 text-xl font-black text-black">{courseName}</h3>
      <p className="mt-1 text-sm text-apple-gray-600">{seasonName}</p>
    </article>
  )
}

export default function PrivateClassCards({
  view,
  focus,
  emptyTitle = '公開頁與其他帳號',
}: {
  view: PrivateClassView | null
  focus: 'duty' | 'enrollment' | 'both' | 'hidden'
  emptyTitle?: string
}) {
  if (!view || focus === 'hidden') {
    return (
      <section className="rounded-2xl border border-dashed border-black/15 bg-white p-5">
        <h2 className="text-xl font-black text-black">{emptyTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">這裡沒有私人任課班，也沒有私人報名班。公開課表、教練名單和其他帳號的後台都讀不到這份資料。</p>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-black/10 bg-apple-gray-50 p-5">
      <p className="text-xs font-black text-apple-blue">{view.nickname}</p>
      <h2 className="mt-1 text-xl font-black text-black">{view.accountName} 登入後</h2>
      <p className="mt-2 text-sm leading-6 text-apple-gray-600">這兩筆只存在程式裡，而且只會在這個帳號登入後出現。沒有寫進報名、任課或公開課表。</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {focus === 'enrollment' ? null : <ClassCard label="教練任課班" seasonName={view.duty.seasonName} courseName={view.duty.courseName} />}
        {focus === 'duty' ? null : <ClassCard label="學員報名班" seasonName={view.enrollment.seasonName} courseName={view.enrollment.courseName} />}
      </div>
    </section>
  )
}
