import type { Currents } from '@digital-lab/simulator'
import { Electrons, isFlowing } from '../wires/Electrons'
import { findPin, type CanvasPin } from '../wires/plugs'
import styles from './Canvas.module.css'

/** Electrons moving through the metal inside a breadboard. */
export function StripFlow({ strips, pins }: { strips: Currents['strips']; pins: CanvasPin[] }) {
  return strips.map(({ partId, from, to, amps, hidden }) => {
    const start = findPin(pins, { partId, pin: from })
    const end = findPin(pins, { partId, pin: to })
    if (hidden || start?.contact !== 'female' || !end || !isFlowing(amps)) return null
    const path = `M${start.x} ${start.y}L${end.x} ${end.y}`
    return (
      <g key={`${partId} ${from} ${to}`} data-strip={`${from} ${to}`}>
        <path className={styles.strip} d={path} />
        <Electrons path={path} current={amps} small />
      </g>
    )
  })
}
