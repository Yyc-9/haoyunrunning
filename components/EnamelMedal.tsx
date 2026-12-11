import { useId, type ReactNode } from 'react'
import styles from './EnamelMedal.module.css'

type Tone = 'silver' | 'gold'

type MedalArt = {
  tone: Tone
  light: string
  enamel: string
  deep: string
  inlay?: ReactNode
  art: (metal: string) => ReactNode
}

function Runner({ fill, x, y, scale }: { fill: string; x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={fill}>
      <circle cx="14.6" cy="4.4" r="2.7" />
      <path d="M12.2 7.4c1.7-.5 4-.2 5 1.4l3.5-2.5c.8-.6 1.9.3 1.3 1.2l-3 2.8c1.7.5 2.9 1.7 3.2 3.3l-2.5.5c-.4-1.3-1.5-2.1-2.7-2.3l.2 3.5 3.7 5.2c.6.8 0 1.9-1 1.7l-1.9-.3-3.3-5.1-1 2.5-4.1 5.4c-.6.8-1.9.6-2.2-.4l.9-2.5 3.5-4.4-1.3-2.7c-1.8.7-3.7.2-4.6-1.2l1.5-1.7c1.4.6 2.7.2 3.3-.8l.3-3.5c-1.6.1-3.1-.7-3.5-2.1l2.4-.9c.2.8 1.1 1.3 2.1.9z" />
    </g>
  )
}

const weekMarks = [0, 1, 2, 3]

const medalArt: Record<string, MedalArt> = {
  'runner-profile': {
    tone: 'silver',
    light: '#d5e2cb',
    enamel: '#b7c9aa',
    deep: '#7f9874',
    art: (metal) => <Runner fill={metal} x={14} y={10} scale={3.15} />,
  },
  'first-course': {
    tone: 'gold',
    light: '#ffc2b4',
    enamel: '#ef8b76',
    deep: '#d16552',
    art: (metal) => (
      <>
        <g fill={metal}>
          <rect x="18" y="12" width="3.2" height="34" rx="1.3" />
          <path d="M21.2 12h30c-7 6.5-7 13 0 19.5H21.2z" />
        </g>
        <Runner fill={metal} x={28} y={46} scale={1.55} />
        <Runner fill={metal} x={46} y={46} scale={1.55} />
        <Runner fill={metal} x={64} y={46} scale={1.55} />
      </>
    ),
  },
  'daily-checkin': {
    tone: 'silver',
    light: '#c5e7f6',
    enamel: '#7ebfe0',
    deep: '#4f97c2',
    inlay: (
      <>
        <path d="M-6 72c28-18 46-6 112-16" stroke="#e37a68" strokeWidth="11" fill="none" strokeLinecap="round" />
        <path d="M6 88c30-16 44-4 100-12" stroke="#f09986" strokeWidth="8" fill="none" strokeLinecap="round" />
      </>
    ),
    art: (metal) => (
      <path fill={metal} fillRule="evenodd" d="M50 8c16.5 0 28 11.2 28 25.2 0 18.6-28 46.8-28 46.8S22 51.8 22 33.2C22 19.2 33.5 8 50 8zm0 16.5a9.2 9.2 0 1 0 .1 0z" />
    ),
  },
  'first-finish': {
    tone: 'gold',
    light: '#3d9a94',
    enamel: '#1a7570',
    deep: '#0d524e',
    inlay: <path d="M-8 40c34-12 58 14 116-4-28 10-62-6-116 12z" fill="#0b3331" />,
    art: (metal) => <Runner fill={metal} x={18} y={16} scale={2.85} />,
  },
  'first-feedback': {
    tone: 'silver',
    light: '#e6dcf4',
    enamel: '#c3b0de',
    deep: '#8d78b4',
    art: (metal) => (
      <g fill={metal}>
        <path d="M22 22h48a14 14 0 0 1 14 14v18a14 14 0 0 1-14 14H46l-14 14v-14H22a14 14 0 0 1-14-14V36a14 14 0 0 1 14-14z" />
        <path d="M40 58c0-8 6-12 12-12 4 0 7 2 8 5 1-3 4-5 8-5 6 0 12 4 12 12 0 10-12 16-20 22-8-6-20-12-20-22z" fill="#8d78b4" />
      </g>
    ),
  },
  'four-week-streak': {
    tone: 'gold',
    light: '#f3a36a',
    enamel: '#d86a32',
    deep: '#a84316',
    art: (metal) => (
      <g fill={metal}>
        <rect x="18" y="20" width="64" height="58" rx="8" />
        <rect x="18" y="20" width="64" height="16" rx="8" />
        <rect x="18" y="28" width="64" height="8" />
        {weekMarks.map((mark) => (
          <rect key={mark} x={26 + mark * 14} y="46" width="10" height="10" rx="2" fill="#a84316" />
        ))}
        {weekMarks.map((mark) => (
          <path key={`check-${mark}`} d={`M${30 + mark * 14} 50.5l2.2 2.4 4.2-4.6`} fill="none" stroke="#fff6d2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
    ),
  },
  'hundred-km': {
    tone: 'silver',
    light: '#b7d4d8',
    enamel: '#6f9aa3',
    deep: '#3f6f78',
    art: (metal) => (
      <>
        <path d="M26 74C40 74 36 48 50 48C64 48 60 26 76 26" fill="none" stroke={metal} strokeWidth="6.5" strokeLinecap="round" />
        <circle cx="26" cy="74" r="5" fill={metal} />
        <circle cx="50" cy="48" r="5" fill={metal} />
        <circle cx="76" cy="26" r="5.4" fill={metal} />
      </>
    ),
  },
  'pb-breakthrough': {
    tone: 'gold',
    light: '#d2b0dc',
    enamel: '#9a6aa8',
    deep: '#6d457c',
    art: (metal) => (
      <g fill={metal}>
        <path d="M34 28h32v16c0 10-8 16-16 16s-16-6-16-16z" />
        <path d="M34 32h-8c0 10 4 16 10 16" fill="none" stroke={metal} strokeWidth="4" />
        <path d="M66 32h8c0 10-4 16-10 16" fill="none" stroke={metal} strokeWidth="4" />
        <rect x="46" y="60" width="8" height="8" />
        <rect x="36" y="68" width="28" height="6" rx="2" />
        <path d="M50 14l3 8h8l-6 5 2 8-7-4-7 4 2-8-6-5h8z" />
      </g>
    ),
  },
  'team-spirit': {
    tone: 'gold',
    light: '#ffd5dc',
    enamel: '#e7a0ae',
    deep: '#c86f84',
    art: (metal) => (
      <>
        <Runner fill={metal} x={10} y={38} scale={1.7} />
        <Runner fill={metal} x={40} y={38} scale={1.7} />
        <path fill={metal} d="M46 22c0-6 5-10 9-10 3 0 5 2 6 4 1-2 3-4 6-4 4 0 9 4 9 10 0 8-9 13-15 18-6-5-15-10-15-18z" />
      </>
    ),
  },
  'full-cycle': {
    tone: 'gold',
    light: '#7fa0d4',
    enamel: '#3e5f9e',
    deep: '#243e74',
    art: (metal) => (
      <g fill={metal}>
        <path d="M24 64l6-30 12 16 8-22 8 22 12-16 6 30z" />
        <rect x="22" y="64" width="56" height="8" rx="3" />
        <circle cx="30" cy="32" r="3.2" />
        <circle cx="50" cy="24" r="3.2" />
        <circle cx="70" cy="32" r="3.2" />
      </g>
    ),
  },
}

const fallbackArt: MedalArt = {
  tone: 'silver',
  light: '#e7e7ea',
  enamel: '#c7c7cc',
  deep: '#8e8e93',
  art: (metal) => <circle cx="50" cy="50" r="16" fill={metal} />,
}

export default function EnamelMedal({ slug, earned }: { slug: string; earned: boolean }) {
  const uid = useId().replace(/:/g, '')
  const design = medalArt[slug] ?? fallbackArt
  const silver = `url(#${uid}-silver)`
  const gold = `url(#${uid}-gold)`
  const metal = design.tone === 'gold' ? gold : silver

  return (
    <span className={`${styles.pin} ${earned ? '' : styles.locked}`} aria-hidden="true">
      <span className={`${styles.rim} ${design.tone === 'gold' ? styles.gold : styles.silver}`}>
        <span
          className={styles.face}
          style={{ background: `radial-gradient(circle at 36% 30%, ${design.light}, ${design.enamel} 58%, ${design.deep})` }}
        >
          {design.inlay ? (
            <svg className={styles.inlay} viewBox="0 0 100 100">
              {design.inlay}
            </svg>
          ) : null}
          <svg className={styles.art} viewBox="0 0 100 100">
            <defs>
              <linearGradient id={`${uid}-silver`} x1="0" y1="0" x2="0.2" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="42%" stopColor="#d5dbe2" />
                <stop offset="100%" stopColor="#8b949e" />
              </linearGradient>
              <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0.15" y2="1">
                <stop offset="0%" stopColor="#fff6d2" />
                <stop offset="45%" stopColor="#e4c16a" />
                <stop offset="100%" stopColor="#a07830" />
              </linearGradient>
            </defs>
            {design.art(metal)}
          </svg>
          <span className={styles.gloss} />
        </span>
      </span>
    </span>
  )
}
