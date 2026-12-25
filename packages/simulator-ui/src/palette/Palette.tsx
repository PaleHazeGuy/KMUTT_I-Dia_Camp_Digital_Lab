import { defaultSettings, PARTS, type PartDefinition } from '@digital-lab/parts'
import { useRef, useState } from 'react'
import { PartDrawing } from '../canvas/PartDrawing'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { useLanguage, useText } from '../i18n'
import styles from './Palette.module.css'

const DRAG_DISTANCE = 5

/** Every word has to be somewhere in the names of the part, and names that start with it come first. Both languages work, whichever one is on. */
export function findParts(search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const startsWith = ({ text }: PartDefinition) => Object.values(text).some(({ name }) => name.toLowerCase().startsWith(words.join(' ')))
  return PARTS.filter(({ text }) => {
    const names = Object.values(text).map(({ name, alsoCalled = '' }) => `${name} ${alsoCalled}`).join(' ').toLowerCase()
    return words.every((word) => names.includes(word))
  }).sort((a, b) => Number(startsWith(b)) - Number(startsWith(a)))
}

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
  const text = useText()
  const language = useLanguage()
  const [search, setSearch] = useState('')
  const found = findParts(search)
  const pressed = useRef<{ x: number; y: number } | null>(null)
  const dragging = useRef(false)

  return (
    <Panel title={text.parts} open={open} onToggle={onToggle}>
      <label className={styles.search}>
        <Icon name="search" />
        <input
          type="search"
          placeholder={text.search}
          aria-label={text.search}
          autoComplete="off"
          spellCheck={false}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSearch('')
            // Not the Enter that finishes a word on some keyboards
            if (event.key === 'Enter' && search.trim() && found.length && !event.nativeEvent.isComposing) onAdd(found[0].type)
          }}
        />
      </label>
      <div className={styles.list}>
        {!found.length && (
          <p className={styles.nothing} role="status">
            {text.nothingFound(search.trim())}
          </p>
        )}
        {found.map((part) => (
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
