import { layoutOf, type PartDefinition } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import type { PointerEvent } from 'react'
import { useLanguage } from '../i18n'
import styles from './Canvas.module.css'
import { PartDrawing } from './PartDrawing'

interface Props {
  part: CircuitPart
  definition: PartDefinition
  selected: boolean
  onPointerDown: (event: PointerEvent) => void
  onFocus: () => void
}

export function PartView({ part, definition, selected, onPointerDown, onFocus }: Props) {
  const text = definition.text[useLanguage()]
  const { box, pins } = layoutOf(definition, part.settings)
  return (
    <g
      className={selected ? `${styles.part} ${styles.selected}` : styles.part}
      transform={`translate(${part.x} ${part.y}) rotate(${part.rotation * 90})`}
      data-part={part.id}
      role="button"
      tabIndex={0}
      aria-label={text.name}
      aria-pressed={selected}
      onPointerDown={onPointerDown}
      onFocus={onFocus}
    >
      <rect className={styles.outline} {...box} rx={6} />
      <PartDrawing definition={definition} settings={part.settings} {...box} />
      {pins.map((pin) => (
        <circle key={pin.id} className={styles.pin} cx={pin.x} cy={pin.y} r={5}>
          <title>{text.pins[pin.id]}</title>
        </circle>
      ))}
    </g>
  )
}
