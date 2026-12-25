import type { Point } from '@digital-lab/parts'
import styles from './Boom.module.css'

const star = (points: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, index) => {
    const angle = (index * Math.PI) / points
    const radius = index % 2 ? inner : 100 - (index % 4) * 8
    return `${(Math.sin(angle) * radius).toFixed(1)},${(-Math.cos(angle) * radius).toFixed(1)}`
  }).join(' ')

const OUTER = star(13, 66)
const INNER = star(11, 58)

/** An explosion that plays once, then leaves some smoke. Works for any part that gives power. */
export function Boom({ at, size }: { at: Point; size: number }) {
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${size / 200})`} className={styles.boom} data-boom>
      {[-34, 6, 40].map((x, index) => (
        <circle key={x} className={styles.smoke} cx={x} cy={-20} r={22} style={{ animationDelay: `${0.5 + index * 0.7}s` }} />
      ))}
      <circle className={styles.ring} r={100} />
      <g className={styles.burst}>
        <polygon points={OUTER} fill="#f0452f" stroke="#7c1a10" strokeWidth={3} strokeLinejoin="round" />
        <polygon points={INNER} fill="#ffb52e" transform="scale(0.8)" />
        <polygon points={INNER} fill="#fff2b3" transform="rotate(16) scale(0.6)" />
      </g>
    </g>
  )
}
