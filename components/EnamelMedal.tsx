import styles from './EnamelMedal.module.css'

export default function EnamelMedal({ slug, earned }: { slug: string; earned: boolean }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/badges/points/${slug}.webp`}
        alt=""
        width={256}
        height={256}
        aria-hidden="true"
        className={earned ? styles.pin : `${styles.pin} ${styles.locked}`}
      />
    </>
  )
}
