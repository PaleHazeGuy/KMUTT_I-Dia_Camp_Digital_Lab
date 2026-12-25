import { findPart } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { PartView } from '../canvas/PartView'
import type { Viewport } from '../canvas/useViewport'
import styles from './SpawnedPart.module.css'

const nothing = () => {}

/** A part on its way from the list to the canvas, already selected, at its real size and on the grid. */
export function SpawnedPart({ part, view }: { part: CircuitPart; view: Viewport['view'] }) {
  const definition = findPart(part.type)
  if (!definition) return null
  return (
    <svg className={styles.layer} data-spawned={part.type}>
      <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
        <PartView
          part={part}
          definition={definition}
          current={0}
          selected
          showPins
          activePin={null}
          onPointerDown={nothing}
          onFocus={nothing}
          onChoosePin={nothing}
          onFocusPin={nothing}
        />
      </g>
    </svg>
  )
}
