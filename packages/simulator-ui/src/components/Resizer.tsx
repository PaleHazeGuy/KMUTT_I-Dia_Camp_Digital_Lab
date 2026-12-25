import { useRef } from 'react'
import styles from './Resizer.module.css'

const KEY_STEP = 20

interface Props {
  label: string
  /** The edge it sits on. Pulling it outwards makes the panel bigger. */
  edge: 'left' | 'top'
  /** How big it is on the screen right now. */
  measure: () => number
  value: number
  min: number
  max: () => number
  normal: number
  onResize: (size: number) => void
}

/** The edge of a panel, to drag it bigger or smaller. Double-click brings the normal size back. */
export function Resizer({ label, edge, measure, value, min, max, normal, onResize }: Props) {
  const drag = useRef<{ from: number; size: number; max: number } | null>(null)
  const position = (event: { clientX: number; clientY: number }) => (edge === 'left' ? event.clientX : event.clientY)
  const resize = (size: number, biggest = max()) => onResize(Math.round(Math.max(min, Math.min(biggest, size))))
  const stop = () => {
    drag.current = null
  }
  return (
    <div
      className={`${styles.resizer} ${styles[edge]}`}
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={edge === 'left' ? 'vertical' : 'horizontal'}
      aria-valuenow={value}
      aria-valuemin={min}
      title={label}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { from: position(event), size: measure(), max: max() }
      }}
      onPointerMove={(event) => drag.current && resize(drag.current.size + drag.current.from - position(event), drag.current.max)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={() => resize(normal)}
      onKeyDown={(event) => {
        const [bigger, smaller] = edge === 'left' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
        if (event.key !== bigger && event.key !== smaller) return
        event.preventDefault()
        // Arrows also move the selected parts
        event.stopPropagation()
        resize(measure() + (event.key === bigger ? KEY_STEP : -KEY_STEP))
      }}
    />
  )
}
