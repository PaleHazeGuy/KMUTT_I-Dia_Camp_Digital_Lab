import styles from './Electrons.module.css'

/** Amps. Less than this is only leakage. */
const VISIBLE = 1e-4
const FULL = 0.02

/** Dots moving along a wire. More current makes them faster. */
export function Electrons({ path, current }: { path: string; current: number }) {
  if (Math.abs(current) < VISIBLE) return null
  const speed = Math.min(130, Math.max(14, 45 * Math.sqrt(Math.abs(current) / FULL)))
  return (
    <g
      className={styles.electrons}
      // Electrons are negative, so they move against the current
      style={{ animationDirection: current > 0 ? 'normal' : 'reverse', animationDuration: `${(32 / speed).toFixed(2)}s` }}
      data-electrons={current > 0 ? 'backward' : 'forward'}
    >
      <path className={styles.rim} d={path} />
      <path className={styles.dot} d={path} />
      <path className={styles.minus} d={path} />
    </g>
  )
}
