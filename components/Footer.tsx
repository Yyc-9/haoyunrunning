'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Instagram, Mail, MapPin, ShoppingBag, TicketCheck } from 'lucide-react'
import { useLanguage } from '@/app/language-context'
import { useSiteContent } from '@/app/site-content-provider'

export default function Footer() {
  const { t } = useLanguage()
  const { brand } = useSiteContent()
  const currentYear = new Date().getFullYear()

  const footerLinks = [
    {
      title: '參加好運',
      links: [
        { name: '訓練課程', href: '/courses' },
        { name: '團練說明', href: '/group-signup' },
      ],
    },
    {
      title: '探索',
      links: [
        { name: '團隊陣容', href: '/team' },
        { name: '榮耀徽章', href: '/achievements' },
        { name: '好運商店', href: '/shop' },
        { name: t.navigation.testimonials, href: '/testimonials' },
        { name: '關於我們', href: '/about' },
      ],
    },
    {
      title: '聯絡',
      links: [
        { name: 'Instagram', href: brand.instagramUrl },
      ],
    },
    {
      title: '法律與政策',
      links: [
        { name: '隱私權政策', href: '/privacy' },
        { name: '課程服務條款', href: '/terms' },
        { name: '取消與退費政策', href: '/refund-policy' },
        { name: '電子發票說明', href: '/invoice' },
      ],
    },
  ]

  const contactInfo = [
    { icon: Instagram, text: brand.instagramHandle },
    { icon: Mail, text: brand.contactText },
    { icon: MapPin, text: brand.address },
  ]

  const socialMedia = [
    { icon: Instagram, href: brand.instagramUrl, isPrimary: true },
  ]

  return (
    <footer className="site-footer mt-auto border-t border-white/10 bg-black text-white">
      <div className="site-footer-inner container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="site-footer-grid grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-6 lg:gap-10">
          {/* Brand Column */}
          <div className="site-footer-brand lg:col-span-2">
            <div className="site-footer-brand-lockup mb-6 flex items-center space-x-3">
              <div className="relative h-12 w-12 overflow-hidden rounded-full border border-white/15 bg-white shadow-sm">
                <Image
                  src={brand.logoUrl}
                  alt={`${brand.brandName} Logo`}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </div>

              <div>
                <h2 className="text-2xl font-bold text-white">
                  {brand.brandName}
                </h2>
                <p className="text-sm text-white/55">
                  {brand.tagline}
                </p>
              </div>
            </div>

            <p className="site-footer-description mb-6 max-w-md text-white/65">
              {brand.footerDescription}
            </p>

            {/* Contact Info */}
            <div className="site-footer-contact space-y-3">
              {contactInfo.map((item, index) => {
                const Icon = item.icon

                return (
                  <div
                    key={index}
                    className={`site-footer-contact-item flex items-center space-x-3 ${index === 2 ? 'site-footer-contact-wide' : ''}`}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 text-white/40" />
                    <span className="text-sm text-white/60">
                      {item.text}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Links Columns */}
          {footerLinks.map((column) => (
            <div key={column.title} className="site-footer-link-column">
              <h3 className="site-footer-link-title mb-4 font-semibold text-white">
                {column.title}
              </h3>

              <ul className="site-footer-link-list space-y-2">
                {column.links.map((link) => (
                  <li key={link.name}>
                    {link.href.startsWith('http') ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="site-footer-link inline-flex min-h-11 items-center text-sm text-white/60 transition-colors duration-200 hover:text-white active:text-white"
                      >
                        {link.name}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="site-footer-link inline-flex min-h-11 items-center text-sm text-white/60 transition-colors duration-200 hover:text-white active:text-white"
                      >
                        {link.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div id="site-footer-admin-feedback" />

        {/* Divider */}
        <div className="site-footer-divider my-8 border-t border-white/15" />

        {/* Bottom Section */}
        <div className="site-footer-bottom flex flex-col items-center justify-between gap-4 md:flex-row">
          <p className="site-footer-copyright mb-4 text-sm text-white/45 md:mb-0">
            © {currentYear} {brand.brandName}. {t.footer.copyright}
          </p>

          {/* Social Media */}
          <div className="site-footer-actions flex items-center space-x-4">
            <Link
              href="/courses"
              className="site-footer-action inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-white hover:text-black active:bg-white/20"
            >
              <TicketCheck aria-hidden="true" className="h-4 w-4" />
              查看課程
            </Link>
            <Link
              href="/shop"
              className="site-footer-action inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-white hover:text-black active:bg-white/20"
            >
              <ShoppingBag aria-hidden="true" className="h-4 w-4" />
              前往商店
            </Link>
            {socialMedia.map((social, index) => {
              const Icon = social.icon

              return (
                <a
                  key={index}
                  href={social.href}
                  aria-label="在 Instagram 關注好運跑班"
                  title="Instagram"
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 ${social.isPrimary
                      ? 'bg-gradient-to-br from-orange-400 to-pink-500 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </a>
              )
            })}
          </div>
        </div>
      </div>
    </footer>
  )
}
