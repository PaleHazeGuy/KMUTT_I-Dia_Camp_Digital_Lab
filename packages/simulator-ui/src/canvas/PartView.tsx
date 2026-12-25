import { layoutOf, type PartDefinition } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import type { PointerEvent } from 'react'
import { useLanguage } from '../i18n'
import styles from './Canvas.module.css'
import { PartDrawing } from './PartDrawing'

interface Props {
  part: CircuitPart
  definition: PartDefinition
  /** Amps going through the part. */
  current: number
  selected: boolean
  /** Clicking it does something right now. */
  pressable?: boolean
  /** Show the pins and let the keyboard reach them. */
  showPins: boolean
  /** The pin under the pointer, or the one a wire would connect to. */
  activePin: string | null
  onPointerDown: (event: PointerEvent) => void
  onFocus: () => void
  onPress?: () => void
  onChoosePin: (pin: string) => void
  onFocusPin: (pin: string | null) => void
}

export function PartView({ part, definition, current, selected, pressable, showPins, activePin, ...on }: Props) {
  const text = definition.text[useLanguage()]
  const { box, pins } = layoutOf(definition, part.settings)
  return (
    <g
      className={`${styles.part} ${selected ? styles.selected : ''} ${showPins ? styles.showPins : ''} ${pressable ? styles.pressable : ''}`}
      transform={`translate(${part.x} ${part.y}) rotate(${part.rotation * 90})`}
      data-part={part.id}
      role="group"
      tabIndex={0}
      aria-label={text.name}
      onPointerDown={on.onPointerDown}
      onFocus={on.onFocus}
      onKeyDown={(event) => {
        if (!pressable || event.target !== event.currentTarget || (event.code !== 'Enter' && event.code !== 'Space')) return
        event.preventDefault()
        on.onPress?.()
      }}
    >
      <rect className={styles.outline} {...box} rx={6} />
      <PartDrawing
        className={styles.drawing}
        definition={definition}
        settings={part.settings}
        style={definition.live?.(current)}
        {...box}
      />
      {pins.map((pin) => (
        <circle
          key={pin.id}
          className={pin.id === activePin ? `${styles.pin} ${styles.active}` : styles.pin}
          cx={pin.x}
          cy={pin.y}
          r={pin.id === activePin ? 8 : 5}
          data-pin={pin.id}
          role="button"
          tabIndex={showPins ? 0 : -1}
          aria-label={`${text.name}, ${text.pins[pin.id].name}. ${text.pins[pin.id].about}`}
          onFocus={() => on.onFocusPin(pin.id)}
          onBlur={() => on.onFocusPin(null)}
          onKeyDown={(event) => {
            if (event.code !== 'Enter' && event.code !== 'Space') return
            event.preventDefault()
            on.onChoosePin(pin.id)
          }}
        />
      ))}
    </g>
  )
}
