import styles from './EnamelMedal.module.css'

const badgeImage: Record<string, string> = {
  'runner-profile': '/points-badges/runner-profile.png',
  'first-course': '/points-badges/first-course.png',
  'daily-checkin': '/points-badges/daily-checkin.png',
  'first-finish': '/points-badges/first-finish.png',
  'first-feedback': '/points-badges/first-feedback.png',
  'four-week-streak': '/points-badges/four-week-streak.png',
  'hundred-km': '/points-badges/hundred-km.png',
  'pb-breakthrough': '/points-badges/pb-breakthrough.png',
  'team-spirit': '/points-badges/team-spirit.png',
  'full-cycle': '/points-badges/full-cycle.png',
}

export default function EnamelMedal({ slug, earned }: { slug: string; earned: boolean }) {
  const src = badgeImage[slug]
  if (!src) return <span className={styles.pin} aria-hidden="true" />

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        width={720}
        height={720}
        aria-hidden="true"
        className={earned ? styles.pin : `${styles.pin} ${styles.locked}`}
      />
    </>
  )
}
