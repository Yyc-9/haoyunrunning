'use client'

import Image from 'next/image'
import { PlayCircle } from 'lucide-react'
import { useSiteContent } from '@/app/site-content-provider'
import { getYouTubeEmbedUrl } from '@/lib/youtube'
import OnDemandVideo from '@/components/OnDemandVideo'

export default function TestimonialsPage() {
  const { pageMedia, testimonials, brand } = useSiteContent()
  const youtubeEmbedUrl = getYouTubeEmbedUrl(testimonials.videoUrl)
  return (
    <div className="mobile-brand-page kinetic-page bg-white pt-24">
      <section className="kinetic-hero relative min-h-[34rem] overflow-hidden bg-black sm:min-h-[40rem]">
        <Image
          src={pageMedia.testimonialsHero}
          alt="好運跑班學員與教練團體合照"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-black/45" />
        <div className="container relative mx-auto flex min-h-[34rem] items-end px-4 pb-14 text-white sm:min-h-[40rem] sm:px-6 sm:pb-20 lg:px-8">
          <div className="max-w-3xl">
            <p className="mb-4 text-sm font-bold uppercase tracking-wide text-white/80">{testimonials.eyebrow}</p>
            <h1 className="testimonials-hero-title text-4xl font-black leading-tight sm:text-5xl lg:text-6xl">{testimonials.title.includes('願意') ? <>{testimonials.title.slice(0, testimonials.title.indexOf('願意'))}<span className="whitespace-nowrap">願意</span>{testimonials.title.slice(testimonials.title.indexOf('願意') + 2)}</> : testimonials.title}</h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-white/88 sm:text-lg">
              {testimonials.description}
            </p>
          </div>
        </div>
      </section>

      {testimonials.videoEnabled && testimonials.videoUrl ? (
        <section className="kinetic-reveal border-b border-black/10 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="container mx-auto max-w-5xl">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white">
                <PlayCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-apple-blue">RUNNER STORIES</p>
                <h2 className="mt-1 text-2xl font-black text-apple-gray-950 sm:text-3xl">{testimonials.videoTitle}</h2>
              </div>
            </div>
            <p className="mb-5 max-w-3xl text-sm leading-7 text-apple-gray-600 sm:text-base">
              {testimonials.videoDescription}
            </p>
            <div className="kinetic-media overflow-hidden rounded-lg border border-black/10 bg-black shadow-sm">
              {youtubeEmbedUrl ? (
                <iframe
                  src={youtubeEmbedUrl}
                  title={testimonials.videoTitle}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="aspect-video h-auto w-full"
                />
              ) : (
                <OnDemandVideo
                  src={testimonials.videoUrl}
                  poster={pageMedia.testimonialsHero}
                  label={testimonials.videoTitle}
                  className="aspect-video h-auto w-full object-contain"
                />
              )}
            </div>
          </div>
        </section>
      ) : null}

      <section className="border-b border-black/10 bg-apple-gray-50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-3xl">
          <h2 className="text-2xl font-black text-apple-gray-950">目前沒有收錄學員引言</h2>
          <p className="mt-4 text-base leading-8 text-apple-gray-700">這一頁沒有學員證言或評價可以引用。下面是訓練路徑的說明，不是學員故事集。最新的訓練現場在官方 Instagram。</p>
          <a href={brand.instagramUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-11 items-center text-sm font-bold text-apple-blue">{testimonials.ctaTitle}</a>
        </div>
      </section>

      <section className="kinetic-hero kinetic-reveal relative isolate flex min-h-[680px] overflow-hidden border-b border-black/10 bg-black text-white">
          <Image
            src={pageMedia.testimonialPathHero}
            alt="好運跑班學員一起訓練與成長"
            fill
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-black/65" />
          <div className="container relative z-10 mx-auto flex w-full max-w-7xl items-center px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
            <div className="w-full">
              <div className="max-w-3xl">
              <p className="text-sm font-black uppercase tracking-wide text-amber-300">{testimonials.pathLabel}</p>
              <h2 className="cjk-title mt-4 text-4xl font-black leading-tight sm:text-6xl">{testimonials.pathTitle}</h2>
              <p className="mt-6 max-w-2xl text-base leading-8 text-white/80 sm:text-xl sm:leading-9">
                {testimonials.pathDescription}
              </p>
              </div>

              <div className="mt-10 grid border-t border-white/25 pt-2 md:grid-cols-3 md:pt-6">
                {testimonials.themes.map((item, index) => (
                  <div
                    key={item.title}
                    className="kinetic-card border-b border-white/20 py-5 last:border-b-0 md:border-b-0 md:border-l md:px-7 md:first:border-l-0 md:first:pl-0"
                  >
                    <p className="text-xs font-black tracking-[0.18em] text-amber-300">
                      {String(index + 1).padStart(2, '0')}
                    </p>
                    <h3 className="mt-3 text-xl font-black leading-7">{item.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-white/72">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
      </section>

    </div>
  )
}
