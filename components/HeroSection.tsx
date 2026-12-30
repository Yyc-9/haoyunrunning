'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'

const ENTRANCE_EASE = [0.16, 1, 0.3, 1] as const
const HERO_MOBILE_IMAGE = '/site-visuals/home-hero-mobile-v2.jpg'

export default function HeroSection() {
  const prefersReducedMotion = useReducedMotion()

  // Keep server and client initial styles identical. Reduced-motion preferences
  // are only available in the browser, so branching `initial` on that value
  // causes a hydration mismatch for people who disable motion system-wide.
  const entrance = { opacity: 0, y: 22 }
  const entranceTransition = (duration: number, delay: number) =>
    prefersReducedMotion
      ? { duration: 0 }
      : { duration, delay, ease: ENTRANCE_EASE }

  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <p className="home-hero-kinetic home-hero-kinetic-run" aria-hidden="true">
        RUN
      </p>
      <p className="home-hero-kinetic home-hero-kinetic-together" aria-hidden="true">
        TOGETHER
      </p>

      <figure className="home-hero-mobile-media" aria-hidden="true">
        <Image
          src={HERO_MOBILE_IMAGE}
          alt=""
          fill
          priority
          sizes="100vw"
          className="home-hero-mobile-image"
        />
      </figure>

      <motion.div
        initial={entrance}
        animate={{ opacity: 1, y: 0 }}
        transition={entranceTransition(0.72, 0.08)}
        className="home-hero-copy"
      >
        <p className="home-hero-kicker">陪伴全球跑者的系統化訓練團隊</p>
        <h1 id="home-hero-title">
          <span>認識跑步，</span>
          <span>找回屬於自己的步調。</span>
        </h1>
        <Link href="/courses" className="home-hero-course-link cursor-pointer">
          查看本期課程
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </motion.div>
    </section>
  )
}
