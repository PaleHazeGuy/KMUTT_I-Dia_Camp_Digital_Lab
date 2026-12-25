import type { LooseEnd, WireColor } from '@digital-lab/simulator'
import type { Point } from '@digital-lab/parts'
import type { PointerEvent } from 'react'
import shake from '../canvas/Shake.module.css'
import { WIRE_FILL, WIRE_LIGHT, WIRE_SHADE } from './colors'
import { Electrons } from './Electrons'
import { Plug } from './Plug'
import { wireExit, wireStart } from './plugs'
import { wirePath } from './wirePath'
import styles from './WireView.module.css'

/** The part of a selected wire that Delete would remove. */
export interface WirePiece {
  kind: 'segment' | 'corner'
  index: number
}

interface Props {
  id: string
  label: string
  from: LooseEnd
  to: LooseEnd
  corners: Point[]
  color: WireColor
  /** Amps from one end to the other. */
  current: number
  selected: boolean
  /** Ends that are plugged into something that is about to blow up. */
  shaking: { from: boolean; to: boolean }
  /** Show the handles for moving its bends. */
  editable: boolean
  piece: WirePiece | null
  onWireDown: (event: PointerEvent) => void
  onPlugDown: (event: PointerEvent, end: 'from' | 'to') => void
  onCornerDown: (event: PointerEvent, index: number) => void
  onFocus: () => void
}

export function WireView({ id, label, from, to, corners, color, current, selected, shaking, editable, piece, ...on }: Props) {
  const points = [wireStart(from), ...corners, wireStart(to)]
  const path = wirePath([wireExit(from), ...points, wireExit(to)])
  return (
    <g
      className={selected ? `${styles.wire} ${styles.selected}` : styles.wire}
      data-wire={id}
      role="group"
      tabIndex={0}
      aria-label={label}
      onFocus={on.onFocus}
    >
      <g onPointerDown={on.onWireDown}>
        <path className={styles.hit} d={path} />
        <path className={styles.halo} d={path} />
        {piece?.kind === 'segment' && (
          <path className={styles.piece} d={wirePath(points.slice(piece.index, piece.index + 2))} data-piece />
        )}
        <WireStroke path={path} color={color} />
        <Electrons path={path} current={current} />
      </g>
      {(['from', 'to'] as const).map((end) => (
        <g
          key={end}
          className={shaking[end] ? `${styles.plug} ${shake.shaking}` : styles.plug}
          onPointerDown={(event) => on.onPlugDown(event, end)}
        >
          <Plug pin={end === 'from' ? from : to} color={color} />
        </g>
      ))}
      {editable &&
        corners.map((corner, index) => (
          <circle
            key={index}
            className={piece?.kind === 'corner' && piece.index === index ? `${styles.corner} ${styles.picked}` : styles.corner}
            cx={corner.x}
            cy={corner.y}
            r={6}
            onPointerDown={(event) => on.onCornerDown(event, index)}
          />
        ))}
    </g>
  )
}

export function WireStroke({ path, color }: { path: string; color: WireColor }) {
  return (
    <g className={styles.stroke}>
      <path className={styles.edge} d={path} />
      <path d={path} stroke={WIRE_SHADE[color]} strokeWidth={7.5} />
      <path d={path} stroke={WIRE_FILL[color]} strokeWidth={5} transform="translate(-0.6 -0.6)" />
      <path d={path} stroke={WIRE_LIGHT[color]} strokeWidth={1.8} transform="translate(-1.3 -1.3)" />
    </g>
  )
}
