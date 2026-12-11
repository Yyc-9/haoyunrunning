'use client'

import { useState } from 'react'
import type { DisplayMedal } from '@/lib/achievement-catalog'
import EnamelMedal from '@/components/EnamelMedal'

export default function MedalRow({ medals }: { medals: DisplayMedal[] }) {
  const [selected, setSelected] = useState(medals.find((medal) => medal.earned)?.slug ?? medals[0]?.slug ?? '')
  const current = medals.find((medal) => medal.slug === selected) ?? medals[0]

  return (
    <div>
      <ul className="flex gap-3 overflow-x-auto px-1 pb-6 pt-2" aria-label="積分徽章">
        {medals.map((medal) => {
          const active = medal.slug === current?.slug
          return (
            <li key={medal.slug} className="w-[5.5rem] shrink-0 sm:w-[6.5rem]">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setSelected(medal.slug)}
                className="flex w-full flex-col items-center gap-2 rounded-xl px-1 py-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              >
                <EnamelMedal slug={medal.slug} earned={medal.earned} />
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
