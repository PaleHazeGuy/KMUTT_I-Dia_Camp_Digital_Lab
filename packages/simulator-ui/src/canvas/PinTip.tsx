import type { PartDefinition } from '@digital-lab/parts'
import { useLanguage, useText } from '../i18n'
import type { CanvasPin } from '../wires/plugs'
import styles from './PinTip.module.css'
import type { Viewport } from './useViewport'

const GAP = 16
const ROOM = { width: 270, height: 150 }
const TOOLBAR = 74
/** Keeps the names printed next to the holes readable. */
const LABELS = 48

interface Props {
  pin: CanvasPin
  definition: PartDefinition
  /** What is in it already, if anything. */
  taken?: 'wire' | 'part'
  viewport: Viewport
}

/** What a pin is called and what it does. Sits outside the part, so it never covers the other pins. */
export function PinTip({ pin, definition, taken, viewport }: Props) {
  const text = useText()
  const part = definition.text[useLanguage()]
  const { name, about } = part.pins[pin.id]
  const { view, ref } = viewport
  const { clientWidth, clientHeight } = ref.current!

  // Holes are in the middle of the board, so go to its edge first
  const inset = pin.contact === 'female' ? pin.edge : 0
  const x = view.x + (pin.x + pin.out.x * inset) * view.zoom
  const y = view.y + (pin.y + pin.out.y * inset) * view.zoom
  const [toX, toY] = [x + pin.out.x * ROOM.width, y + pin.out.y * ROOM.height]
  const flip = toX < 0 || toX > clientWidth || toY < TOOLBAR || toY > clientHeight ? -1 : 1
  const side = { x: pin.out.x * flip, y: pin.out.y * flip }
  // No room outside the board, so go over it, but not over the pin and its name
  const back = pin.contact === 'female' && flip < 0 ? (inset + LABELS) * view.zoom : 0
  const edge = ROOM.width / 2
  const left = side.x ? x : Math.min(clientWidth - edge, Math.max(edge, x))

  return (
    <div
      className={styles.tip}
      style={{
        left: left + side.x * (GAP + back),
        top: y + side.y * (GAP + back),
        translate: `${(side.x - 1) * 50}% ${(side.y - 1) * 50}%`,
      }}
      aria-hidden
      data-tip
    >
      <div className={styles.part}>
        {part.name}
        <span className={styles.contact}>{pin.contact === 'male' ? text.leg : text.hole}</span>
      </div>
      <strong className={styles.name}>{name}</strong>
      <p className={styles.about}>{about}</p>
      {taken && (
        <p className={styles.taken}>
          {taken === 'wire' ? text.hasWire : pin.contact === 'male' ? text.legPluggedIn : text.holeTaken}
        </p>
      )}
    </div>
  )
}
