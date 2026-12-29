import { revalidateTag } from 'next/cache'

export const PUBLIC_SITE_CONTENT_TAG = 'site-content'
export const HOME_HERO_SLIDES_TAG = 'home-hero-slides'
export const PUBLIC_SITE_CONTENT_REVALIDATE_SECONDS = 30

export function revalidatePublicSiteContent(options: { heroSlides?: boolean } = {}) {
  revalidateTag(PUBLIC_SITE_CONTENT_TAG)
  if (options.heroSlides) revalidateTag(HOME_HERO_SLIDES_TAG)
}
