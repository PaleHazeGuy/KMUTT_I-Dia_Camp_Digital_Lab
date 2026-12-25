import { defaultSettings, findPart, layoutOf, placeAround } from '@digital-lab/parts'
import { PartDrawing } from '../canvas/PartDrawing'
import type { Viewport } from '../canvas/useViewport'
import type { Spawn } from './Palette'
import styles from './SpawnedPart.module.css'

/** A part on its way from the list to the canvas, already at its real size and on the grid. */
export function SpawnedPart({ spawn, viewport }: { spawn: Spawn; viewport: Viewport }) {
  const definition = findPart(spawn.type)
  if (!definition) return null
  const settings = defaultSettings(definition)
  const { x, y } = placeAround(definition, settings, viewport.toWorld(spawn.clientX, spawn.clientY))
  const { view } = viewport
  return (
    <svg className={styles.layer} data-spawned={spawn.type}>
      <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom}) translate(${x} ${y})`}>
        <PartDrawing definition={definition} settings={settings} {...layoutOf(definition, settings).box} />
      </g>
    </svg>
  )
}
