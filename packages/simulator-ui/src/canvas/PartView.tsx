import { layoutOf, type PartDefinition } from '@digital-lab/parts'
import type { CircuitPart, PinStates } from '@digital-lab/simulator'
import type { PointerEvent } from 'react'
import { useLanguage } from '../i18n'
import styles from './Canvas.module.css'
import { PartDrawing } from './PartDrawing'
import shake from './Shake.module.css'

interface Props {
  part: CircuitPart
  definition: PartDefinition
  /** Got too much current. */
  burnt?: boolean
  /** About to blow up. */
  shaking?: boolean
  /** Amps going through the part. */
  current: number
  /** Amps going in at each pin. */
  into?: Record<string, number>
  /** What the code does, for a board that is running. */
  pins?: PinStates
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
  /** After pressing it with the keyboard. */
  onLetGo?: () => void
  onChoosePin: (pin: string) => void
  onFocusPin: (pin: string | null) => void
}

export function PartView({ part, definition, burnt, shaking, current, into, pins: states, selected, pressable, showPins, activePin, ...on }: Props) {
  const text = definition.text[useLanguage()]
  const { box, pins } = layoutOf(definition, part.settings)
  const hasHoles = definition.contact === 'female'
  const joined = hasHoles && activePin && definition.electrics(part.settings).find((it) => it.kind === 'join' && !it.hidden && it.pins.includes(activePin))
  return (
    <g
      className={`${styles.part} ${selected ? styles.selected : ''} ${showPins ? styles.showPins : ''} ${pressable && definition.press ? styles.pressable : ''} ${shaking ? shake.shaking : ''}`}
      transform={`translate(${part.x} ${part.y}) rotate(${part.rotation * 90})`}
      data-part={part.id}
      role="group"
      tabIndex={0}
      aria-label={text.name}
      onPointerDown={on.onPointerDown}
      onFocus={on.onFocus}
      onKeyUp={on.onLetGo}
      onBlur={on.onLetGo}
      onKeyDown={(event) => {
        if (!pressable || event.target !== event.currentTarget || (event.code !== 'Enter' && event.code !== 'Space')) return
        event.preventDefault()
        on.onPress?.()
      }}
    >
      <rect className={styles.outline} {...box} rx={6} />
      <g className={burnt && definition.limit?.then === 'shorts' ? styles.blownUp : undefined}>
        <PartDrawing
          className={styles.drawing}
          definition={definition}
          settings={part.settings}
          data-burnt={burnt}
          style={definition.live?.(current, states, into)}
          {...box}
        />
      </g>
      {joined && joined.kind === 'join' && (
        <path
          className={styles.joined}
          d={`M${pins.filter(({ id }) => joined.pins.includes(id)).map(({ x, y }) => `${x} ${y}`).join('L')}`}
          data-joined
        />
      )}
      {/* A ring around all 400 holes of a breadboard would be too much */}
      {pins.filter(({ id }) => pins.length < 100 || id === activePin).map((pin) => (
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
