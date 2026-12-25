import type { PlacedPin, Point } from '@digital-lab/parts'
import type { WireColor } from '@digital-lab/simulator'
import { WIRE_FILL } from './colors'
import { HOUSING, plugFor } from './plugs'
import styles from './Plug.module.css'

export function Plug({ pin, color }: { pin: PlacedPin; color: WireColor }) {
  return plugFor(pin) === 'female' ? <FemalePlug pin={pin} /> : <MalePlug at={pin} color={color} />
}

/** Slides over a leg. Drawn pointing down, then turned away from the part. */
function FemalePlug({ pin }: { pin: PlacedPin }) {
  const angle = (Math.atan2(pin.out.y, pin.out.x) * 180) / Math.PI - 90
  return (
    <g transform={`translate(${pin.x} ${pin.y}) rotate(${angle})`} data-plug="female">
      <rect className={styles.housing} x={-7} y={-5} width={14} height={HOUSING + 5} rx={1.5} />
      <path className={styles.shine} d={`M-4.5 -2V${HOUSING - 4}`} />
      <path className={styles.window} d="M-4 20H4V40H3V29H-3V40H-4Z" />
      <rect className={styles.metal} x={-3.5} y={21.5} width={7} height={6} rx={0.5} />
    </g>
  )
}

/** Goes into a hole, seen from above. */
export function MalePlug({ at, color }: { at: Point; color: WireColor }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} data-plug="male">
      <rect className={styles.housing} x={-6} y={-6} width={12} height={12} rx={1.5} />
      <circle r={3.5} fill={WIRE_FILL[color]} />
    </g>
  )
}
