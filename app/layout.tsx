import type { Metadata, Viewport } from 'next'
import { Barlow, Barlow_Condensed, Noto_Sans_TC } from 'next/font/google'
import './globals.css'
import './home-mobile-background.css'
import './redesign.css'
import NavigationWrapper from '@/components/NavigationWrapper'
import Footer from '@/components/Footer'
import { AuthProvider } from './providers'
import { ToastProvider } from './toast-provider'
import { CartProvider } from './cart-provider'
import { LanguageProvider } from './language-context'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { SiteContentProvider } from './site-content-provider'
import { getPublicSiteContent } from '@/lib/public-site-content-server'
import { supabaseProjectRef } from '@/lib/signed-in-view-cache'

const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-barlow',
  display: 'swap',
})

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-barlow-condensed',
  display: 'swap',
})

const notoSansTC = Noto_Sans_TC({
  subsets: ['latin'],
  weight: ['400', '500', '700', '900'],
  variable: '--font-noto-sans-tc',
  display: 'swap',
  preload: false,
})

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  metadataBase: new URL('https://nurturerunningteam.com'),
  title: '好運跑班 - 科學訓練，跑出好運',
  description: '好運跑班提供系統化跑步訓練、團體課程與教練指導，陪伴跑者穩定累積、備戰目標賽事。',
  openGraph: {
    type: 'website',
    locale: 'zh_TW',
    siteName: '好運跑班',
    title: '好運跑班 - 科學訓練，跑出好運',
    description: '系統化跑步訓練、團體課程與教練指導，陪伴跑者穩定累積、備戰目標賽事。',
    images: [{ url: '/goodluck-anniversary-7089.jpg', alt: '好運跑班團隊與學員' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '好運跑班 - 科學訓練，跑出好運',
    description: '系統化跑步訓練、團體課程與教練指導。',
    images: ['/goodluck-anniversary-7089.jpg'],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [{ url: '/goodluck-logo-nav.jpg', type: 'image/jpeg' }],
    apple: '/goodluck-logo-nav.jpg',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const published = await getPublicSiteContent().catch(() => null)
  const initialContent = published?.content ?? null
  const projectRef = supabaseProjectRef()
  const knownSessionScript = `(function(){try{var ref=${JSON.stringify(projectRef)};if(!ref)return;var raw=localStorage.getItem("sb-"+ref+"-auth-token");var session=raw?JSON.parse(raw):null;var user=session&&(session.user||(session.currentSession&&session.currentSession.user));var userId=user&&user.id;if(!userId)return;var saved=JSON.parse(sessionStorage.getItem("hy-view:"+userId+":account")||"null");var savedUser=saved&&saved.value&&saved.value.user;var profile=saved&&saved.value&&saved.value.account&&saved.value.account.profile;var accountKnown=!!(savedUser&&savedUser.id===userId&&profile&&profile.id===userId&&(savedUser.role==="student"||savedUser.role==="coach"||savedUser.role==="admin"));if(accountKnown)document.documentElement.setAttribute("data-hy-known","1");if(accountKnown&&savedUser.role!=="admin")return;if(!sessionStorage.getItem("hy-view:"+userId+":admin-dashboard"))return;var ownerRaw=sessionStorage.getItem("hy-view:"+userId+":admin-owner");var owner=ownerRaw?JSON.parse(ownerRaw):null;var ownerOk=!!(owner&&owner.userId===userId&&owner.value===userId);var legacy=accountKnown&&savedUser.role==="admin";if(ownerOk||legacy)document.documentElement.setAttribute("data-hy-admin","1");}catch(e){}})()`
  return (
    <html lang="zh-TW" className={`scroll-smooth ${barlow.variable} ${barlowCondensed.variable} ${notoSansTC.variable}`} suppressHydrationWarning>
      <body className={`${notoSansTC.className} min-h-screen bg-[var(--color-background)] text-[var(--color-foreground)]`}>
        <script dangerouslySetInnerHTML={{ __html: knownSessionScript }} />
        <LanguageProvider>
          <SiteContentProvider
            initialContent={initialContent}
            initialCurrentSeason={published?.currentSeason ?? null}
            initialLateJoinSeason={published?.lateJoinSeason ?? null}
            initialLateJoinCourseOverrides={published?.lateJoinCourseOverrides ?? {}}
          >
            <AuthProvider>
              <CartProvider>
                <ToastProvider>
                  <div className="relative flex min-h-screen flex-col">
                    <NavigationWrapper />
                    <main className="flex-1">{children}</main>
                    <Footer />
                  </div>
                </ToastProvider>
              </CartProvider>
            </AuthProvider>
          </SiteContentProvider>
        </LanguageProvider>
        {process.env.VERCEL ? <SpeedInsights /> : null}
      </body>
    </html>
  )
}
