import { defaultSettings, PARTS } from '@digital-lab/parts'
import { useRef } from 'react'
import { PartDrawing } from '../canvas/PartDrawing'
import { Panel } from '../components/Panel'
import { useLanguage, useText } from '../i18n'
import styles from './Palette.module.css'

const DRAG_DISTANCE = 5

export interface Spawn {
  type: string
  clientX: number
  clientY: number
}

interface Props {
  open: boolean
  onToggle: () => void
  onAdd: (type: string) => void
  /** Called while a part is dragged out of the list. */
  onDrag: (spawn: Spawn) => void
  onDrop: (spawn: Spawn) => void
  onCancel: () => void
}

export function Palette({ open, onToggle, onAdd, onDrag, onDrop, onCancel }: Props) {
  const language = useLanguage()
  const pressed = useRef<{ x: number; y: number } | null>(null)
  const dragging = useRef(false)

  return (
    <Panel title={useText().parts} open={open} onToggle={onToggle}>
      <div className={styles.list}>
        {PARTS.map((part) => (
          <button
            key={part.type}
            type="button"
            className={styles.item}
            onPointerDown={(event) => {
              if (event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              pressed.current = { x: event.clientX, y: event.clientY }
              dragging.current = false
            }}
            onPointerMove={({ clientX, clientY }) => {
              if (!pressed.current) return
              const distance = Math.hypot(clientX - pressed.current.x, clientY - pressed.current.y)
              if (distance > DRAG_DISTANCE) dragging.current = true
              if (dragging.current) onDrag({ type: part.type, clientX, clientY })
            }}
            onPointerUp={({ clientX, clientY, currentTarget }) => {
              pressed.current = null
              if (!dragging.current) return
              // The dropped part is selected now, not this button
              currentTarget.blur()
              onDrop({ type: part.type, clientX, clientY })
            }}
            onPointerCancel={() => {
              pressed.current = null
              onCancel()
            }}
            onClick={() => {
              // Dragging ends with a click too
              if (!dragging.current) onAdd(part.type)
              dragging.current = false
            }}
          >
            <PartDrawing className={styles.drawing} definition={part} settings={defaultSettings(part)} aria-hidden />
            {part.text[language].name}
          </button>
        ))}
      </div>
    </Panel>
  )
}
