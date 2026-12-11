'use client'

import { useState } from 'react'
import {
  Award, CalendarCheck2, Crown, HeartHandshake, MapPin, Medal, MessageCircleHeart,
  Route, TicketCheck, Trophy, UserRound,
} from 'lucide-react'
import type { DisplayMedal } from '@/lib/achievement-catalog'

const achievementIcons = {
  'user-round': UserRound,
  'ticket-check': TicketCheck,
  'map-pin': MapPin,
  'message-circle-heart': MessageCircleHeart,
  'calendar-check': CalendarCheck2,
  route: Route,
  medal: Medal,
  trophy: Trophy,
  'heart-handshake': HeartHandshake,
  crown: Crown,
  award: Award,
} as const

const earnedTone = {
  common: 'bg-emerald-100 text-emerald-700 ring-emerald-300',
  rare: 'bg-blue-100 text-blue-700 ring-blue-300',
  epic: 'bg-violet-100 text-violet-700 ring-violet-300',
  legendary: 'bg-amber-100 text-amber-700 ring-amber-300',
} as const

export default function MedalRow({ medals }: { medals: DisplayMedal[] }) {
  const [selected, setSelected] = useState(medals.find((medal) => medal.earned)?.slug ?? medals[0]?.slug ?? '')
  const current = medals.find((medal) => medal.slug === selected) ?? medals[0]

  return (
    <div>
      <ul className="flex gap-3 overflow-x-auto pb-2" aria-label="榮耀勳章">
        {medals.map((medal) => {
          const Icon = achievementIcons[medal.icon as keyof typeof achievementIcons] ?? Award
          const active = medal.slug === current?.slug
          return (
            <li key={medal.slug} className="w-[4.5rem] shrink-0">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setSelected(medal.slug)}
                className="flex w-full flex-col items-center gap-2 rounded-xl px-1 py-1 text-center"
              >
                <span className={`flex h-14 w-14 items-center justify-center rounded-full ring-1 ${medal.earned ? earnedTone[medal.rarity] : 'bg-neutral-200 text-neutral-400 ring-neutral-300'}`}>
                  <Icon aria-hidden="true" className={`h-7 w-7 ${medal.earned ? '' : 'fill-neutral-400 text-neutral-400'}`} strokeWidth={medal.earned ? 2 : 1.25} />
                </span>
                <span className={`line-clamp-2 text-[11px] font-black leading-4 ${medal.earned ? 'text-black' : 'text-neutral-400'}`}>{medal.name}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {current ? (
        <p className="mt-3 rounded-xl bg-apple-gray-100 px-4 py-3 text-sm leading-6 text-apple-gray-700">
          <span className="font-black text-black">{current.name}</span>
          {' · '}
          {current.earned ? `${current.points} 分。${current.reason || current.description}` : `尚未解鎖。${current.unlockHint} 解鎖後可得 ${current.points} 分。`}
        </p>
      ) : null}
    </div>
  )
}
