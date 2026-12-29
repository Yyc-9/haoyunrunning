import type { NextConfig } from 'next'
import { COURSE_SLUG_REDIRECTS } from './lib/public-course-slugs'

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    '/api/course-enrollments/payment-info': ['./private/course-registration/payment-info.jpg', './private/course-registration/payment-qr.png'],
  },
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self)',
          },
          {
            key: 'Content-Security-Policy-Report-Only',
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "object-src 'none'",
              "frame-ancestors 'none'",
              "form-action 'self'",
              "img-src 'self' blob: data: https://*.supabase.co https://lh3.googleusercontent.com",
              "media-src 'self' blob: https://*.supabase.co",
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://js.stripe.com",
              'upgrade-insecure-requests',
            ].join('; '),
          },
        ],
      },
    ]
  },
  async redirects() {
    return Object.entries(COURSE_SLUG_REDIRECTS).flatMap(([from, to]) => [
      { source: `/courses/${from}`, destination: `/courses/${to}`, permanent: true },
      { source: `/courses/${from}/:path*`, destination: `/courses/${to}/:path*`, permanent: true },
    ])
  },
  images: {
    // Local `next dev` image optimization is a common first-load bottleneck.
    unoptimized: process.env.NODE_ENV === 'development',
    qualities: [75, 90, 95],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/site-media/**',
      },
    ],
  },
}

export default nextConfig
