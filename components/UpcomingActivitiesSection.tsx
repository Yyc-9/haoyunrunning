'use client'

import Link from 'next/link'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { ArrowUpRight, CalendarDays, PartyPopper, UsersRound, type LucideIcon } from 'lucide-react'
import { useSiteContent } from '@/app/site-content-provider'
import type { HomeActivity } from '@/lib/site-content'
import { GROUP_PRACTICE_PATH, isGroupPractice, publicActivityAction, publicActivityHref } from '@/lib/group-practice'

const icons = [PartyPopper, UsersRound]
const ENTRANCE_EASE = [0.16, 1, 0.3, 1] as const

type ActivityCardProps = {
  activity: HomeActivity
  sourceActivity: HomeActivity
  icon: LucideIcon
  index: number
  compact?: boolean
}

function ActivityCard({ activity, sourceActivity, icon: Icon, index, compact = false }: ActivityCardProps) {
  const prefersReducedMotion = useReducedMotion()
  const rotateX = useMotionValue(0)
  const rotateY = useMotionValue(0)
  const springRotateX = useSpring(rotateX, { stiffness: 180, damping: 22, mass: 0.8 })
  const springRotateY = useSpring(rotateY, { stiffness: 180, damping: 22, mass: 0.8 })
  const href = publicActivityHref(sourceActivity)
  const action = activity.action || publicActivityAction(sourceActivity) || '閱讀公告'
  const isExternal = href.startsWith('http')

  if (isGroupPractice(sourceActivity)) {
    const explainerHref = href || GROUP_PRACTICE_PATH
    return (
      <article className="rounded-2xl border border-apple-gray-200 bg-white px-5 py-2 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <details className="announcement-details min-w-0 flex-1">
            <summary className="min-h-11 cursor-pointer py-2 text-base font-bold text-apple-blue">{activity.title}</summary>
            <p className="announcement-copy group-practice-summary whitespace-pre-wrap break-words pb-3 text-base leading-7 text-apple-gray-600">{activity.description}</p>
          </details>
          <Link href={explainerHref} className="mt-2 inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-semibold text-apple-blue">
            {action}
            <ArrowUpRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
      </article>
    )
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    rotateX.set(y * -3)
    rotateY.set(x * 4)
  }

  const resetTilt = () => {
    rotateX.set(0)
    rotateY.set(0)
  }

  const content = (
    <motion.article
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.28 }}
      transition={prefersReducedMotion
        ? { duration: 0 }
        : { duration: 0.62, delay: index * 0.08, ease: ENTRANCE_EASE }}
      style={prefersReducedMotion
        ? undefined
        : { rotateX: springRotateX, rotateY: springRotateY, transformPerspective: 900 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      className={`relative h-full overflow-hidden rounded-3xl border border-apple-gray-200 bg-white shadow-sm transition-[border-color,box-shadow] duration-300 group-hover:border-apple-blue/35 group-hover:shadow-xl group-hover:shadow-black/10 group-focus-visible:border-apple-blue/40 group-focus-visible:shadow-xl group-focus-visible:shadow-black/10 ${compact ? 'min-h-0 p-5' : 'min-h-[238px] p-7'}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-[72px] -top-[76px] h-[180px] w-[180px] rounded-full transition-transform duration-300 group-hover:scale-125 group-focus-visible:scale-125 ${index % 2 === 0 ? 'bg-apple-blue/[0.07]' : 'bg-apple-orange/[0.09]'}`}
      />
      <div className="relative z-10">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-apple-blue to-apple-orange shadow-sm transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105 group-focus-visible:-rotate-3 group-focus-visible:scale-105">
          <Icon className="h-6 w-6 text-white" />
        </div>
        <h3 className="mb-3 text-xl font-bold text-apple-gray-900">
          {activity.title}
        </h3>
        <p className={`${compact ? 'mb-4' : 'mb-8'} max-w-lg whitespace-pre-wrap break-words leading-7 text-apple-gray-600`}>{activity.description}</p>
        <div className="inline-flex items-center text-sm font-semibold text-apple-blue">
          {action}
          <ArrowUpRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1 group-focus-visible:translate-x-1 group-focus-visible:-translate-y-1" />
        </div>
      </div>
    </motion.article>
  )

  const linkClassName = 'group block rounded-3xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-apple-blue/25'

  if (!href) return (
    <article className="rounded-3xl border border-apple-gray-200 bg-white p-7 shadow-sm">
      <h3 className="mb-3 text-xl font-bold text-apple-gray-900">{activity.title}</h3>
      <details className="announcement-details">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold text-apple-blue">閱讀公告</summary>
        <p className="announcement-copy whitespace-pre-wrap break-words text-base leading-7 text-apple-gray-600">{activity.description}</p>
      </details>
    </article>
  )

  return isExternal ? (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={linkClassName}
      aria-label={`${action}：${activity.title}`}
    >
      {content}
    </a>
  ) : (
    <Link
      href={href}
      className={linkClassName}
      aria-label={`${action}：${activity.title}`}
    >
      {content}
    </Link>
  )
}

export default function UpcomingActivitiesSection() {
  const { activities: recentActivities, sourceActivities, home } = useSiteContent()
  const prefersReducedMotion = useReducedMotion()

  if (recentActivities.length === 0) return null

  const foldedOnly = sourceActivities.length > 0 && sourceActivities.every(isGroupPractice)
  const singleActivity = recentActivities.length === 1

  return (
    <section id="updates" className={foldedOnly || singleActivity ? 'bg-apple-gray-100 py-8 md:py-10' : 'bg-apple-gray-100 py-20'}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className={foldedOnly || singleActivity ? 'mb-4 max-w-3xl' : 'mb-12 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'}>
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.6, ease: ENTRANCE_EASE }}
            viewport={{ once: true, amount: 0.35 }}
          >
            <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-apple-blue">
              {home.activitiesLabel}
            </p>
            <h2 className={singleActivity ? 'text-2xl font-bold text-apple-blue md:text-3xl' : 'text-3xl font-bold text-apple-blue md:text-4xl'}>
              {home.activitiesTitle}
            </h2>
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.6, delay: 0.08, ease: ENTRANCE_EASE }}
            viewport={{ once: true, amount: 0.35 }}
            className="cjk-title max-w-2xl text-lg leading-8 text-apple-gray-600"
          >
            {home.activitiesDescription}
          </motion.p>
        </div>

        <div className={foldedOnly || singleActivity ? 'max-w-3xl' : 'grid gap-6 md:grid-cols-2'}>
          {recentActivities.map((activity, index) => {
            const Icon = icons[index] ?? CalendarDays
            return <ActivityCard key={`${activity.title}-${activity.href}`} activity={activity} sourceActivity={sourceActivities[index] ?? activity} icon={Icon} index={index} compact={singleActivity} />
          })}
        </div>
      </div>
    </section>
  )
}
