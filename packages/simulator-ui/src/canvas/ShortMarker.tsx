import type { Point } from '@digital-lab/parts'
import styles from './ShortMarker.module.css'

/** Points at what causes a short circuit. Stays the same size at every zoom. */
export function ShortMarker({ at, zoom }: { at: Point; zoom: number }) {
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${1 / zoom})`} className={styles.marker} data-short>
      <circle className={styles.pulse} r={15} />
      <circle className={styles.badge} r={15} />
      <path className={styles.sign} d="M0 -7.5V1.5M0 7V7.1" />
    </g>
  )
}
