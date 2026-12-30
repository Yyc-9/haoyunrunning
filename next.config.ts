import type { NextConfig } from 'next'
import { contentSecurityPolicy } from './lib/content-security-policy'
import { COURSE_SLUG_REDIRECTS } from './lib/public-course-slugs'

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    '/api/course-enrollments/payment-info': ['./private/course-registration/payment-info.jpg', './private/course-registration/payment-qr.png'],
  },
  poweredByHeader: false,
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
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy,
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
