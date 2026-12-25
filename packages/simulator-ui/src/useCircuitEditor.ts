import { boundsOf, centerOf, defaultSettings, findPart, rotateInPlace, snap, type Point } from '@digital-lab/parts'
import {
  addPart,
  emptyCircuit,
  record,
  redo,
  removePart,
  startHistory,
  undo,
  updatePart,
  type Circuit,
} from '@digital-lab/simulator'
import { useState } from 'react'

export function useCircuitEditor() {
  const [history, setHistory] = useState(() => startHistory(emptyCircuit))
  const [selectedId, select] = useState<string | null>(null)
  const circuit = history.present
  const selected = circuit.parts.find((part) => part.id === selectedId) ?? null

  const change = (edit: (circuit: Circuit) => Circuit) => setHistory((old) => record(old, edit(old.present)))

  return {
    circuit,
    selected,
    select,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => setHistory(undo),
    redo: () => setHistory(redo),

    bounds() {
      const all = circuit.parts.flatMap((part) => {
        const definition = findPart(part.type)
        return definition ? [boundsOf(definition, part.settings, part)] : []
      })
      if (!all.length) return null
      return {
        left: Math.min(...all.map((box) => box.left)),
        top: Math.min(...all.map((box) => box.top)),
        right: Math.max(...all.map((box) => box.right)),
        bottom: Math.max(...all.map((box) => box.bottom)),
      }
    },

    add(type: string, middle: Point) {
      const definition = findPart(type)
      if (!definition) return
      const settings = defaultSettings(definition)
      const center = centerOf(definition, settings)
      let x = snap(middle.x) - center.x
      let y = snap(middle.y) - center.y
      while (circuit.parts.some((part) => part.x === x && part.y === y)) {
        x += 32
        y += 32
      }
      const id = crypto.randomUUID()
      change((old) => addPart(old, { id, type, x, y, rotation: 0, settings }))
      select(id)
    },

    move(id: string, to: Point) {
      const part = circuit.parts.find((other) => other.id === id)
      if (!part || (part.x === to.x && part.y === to.y)) return
      change((old) => updatePart(old, id, to))
    },

    rotateSelected() {
      const definition = selected && findPart(selected.type)
      if (!definition) return
      const place = rotateInPlace(selected, centerOf(definition, selected.settings))
      change((old) => updatePart(old, selected.id, place))
    },

    changeSetting(key: string, value: string) {
      if (!selected) return
      change((old) => updatePart(old, selected.id, { settings: { ...selected.settings, [key]: value } }))
    },

    removeSelected() {
      if (selected) change((old) => removePart(old, selected.id))
    },
  }
}
