import type { ScheduleBadge, ScheduleBadgePosition } from '@/lib/schedule-badge'
import { scheduleBadgeFills } from '@/lib/schedule-badge'

const shapeTransform: Record<ScheduleBadgePosition, string | undefined> = {
  'top-right': undefined,
  'top-left': 'translate(64 0) scale(-1 1)',
  'bottom-right': 'translate(0 64) scale(1 -1)',
  'bottom-left': 'translate(64 64) scale(-1 -1)',
}

const textPlacement: Record<ScheduleBadgePosition, { x: number; y: number; rotate: number }> = {
  'top-right': { x: 38, y: 30, rotate: 50 },
  'top-left': { x: 26, y: 30, rotate: -50 },
  'bottom-right': { x: 38, y: 38, rotate: -50 },
  'bottom-left': { x: 26, y: 38, rotate: 50 },
}

const cornerClass: Record<ScheduleBadgePosition, string> = {
  'top-right': 'right-0 top-0',
  'top-left': 'left-0 top-0',
  'bottom-right': 'right-0 bottom-0',
  'bottom-left': 'left-0 bottom-0',
}

export function CourseScheduleBadge({ badge, size = 44 }: { badge: ScheduleBadge; size?: number }) {
  const label = badge.type === 'new' ? 'NEW' : badge.text || ''
  const fill = badge.type === 'new' ? scheduleBadgeFills.gold : scheduleBadgeFills[badge.style]
  const text = textPlacement[badge.position]
  const fontSize = label.length > 4 ? 13 : label.length > 3 ? 16 : 22
  return (
    <span className={`course-schedule-badge pointer-events-none absolute z-[2] ${cornerClass[badge.position]}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible">
        <g transform={shapeTransform[badge.position]}>
          <path
            fill={fill}
            d="M16 7.5H44.5C52.8 7.5 56.5 11.2 56.5 19.2V45.2C56.5 53.2 52.6 57.2 45.2 54.6L13.2 18.8C9.2 14.2 10.4 7.5 16 7.5Z"
          />
        </g>
        <text
          x={text.x}
          y={text.y}
          fill="#fff"
          fontSize={fontSize}
          fontStyle="italic"
          fontWeight="800"
          letterSpacing={label.length > 3 ? '0' : '0.5'}
          textAnchor="middle"
          dominantBaseline="middle"
          transform={`rotate(${text.rotate} ${text.x} ${text.y})`}
          fontFamily="Arial, 'Noto Sans TC', sans-serif"
        >
          {label}
        </text>
      </svg>
    </span>
  )
}
