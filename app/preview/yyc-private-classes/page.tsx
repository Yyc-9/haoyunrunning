import PrivateClassCards from '@/components/PrivateClassCards'
import { privateClassesFor, YYC_ACCOUNT_ID } from '@/lib/yyc-private-classes'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '私人班級預覽',
  robots: { index: false, follow: false },
}

export default function YycPrivateClassesPreviewPage() {
  const yyc = privateClassesFor(YYC_ACCOUNT_ID)
  const otherAccount = privateClassesFor('11111111-1111-4111-8111-111111111111')

  return (
    <div className="min-h-screen bg-apple-gray-50 px-4 py-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-bold leading-6 text-amber-950">
          這是程式裡的範例預覽，沒有寫入報名、任課或公開課表。公開網站不會多出這兩個關係。
        </p>
        <section id="duty">
          <h2 className="mb-3 text-lg font-black">YYC 登入後的教練任課班</h2>
          <PrivateClassCards view={yyc} focus="duty" />
        </section>
        <section id="enrollment">
          <h2 className="mb-3 text-lg font-black">YYC 登入後的學員報名班</h2>
          <PrivateClassCards view={yyc} focus="enrollment" />
        </section>
        <section id="hidden">
          <h2 className="mb-3 text-lg font-black">其他帳號與訪客</h2>
          <PrivateClassCards view={otherAccount} focus="hidden" />
        </section>
      </div>
    </div>
  )
}
