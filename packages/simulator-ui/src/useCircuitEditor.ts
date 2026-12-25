import { boundsOf, centerOf, defaultSettings, findPart, placeAround, rotateInPlace, type Point } from '@digital-lab/parts'
import {
  addPart,
  addWire,
  canConnect,
  emptyCircuit,
  movePlug,
  record,
  redo,
  removePart,
  removeWire,
  startHistory,
  undo,
  updatePart,
  updateWire,
  withoutSegment,
  type Circuit,
  type CircuitPart,
  type PinRef,
  type Wire,
  type WireEnd,
  type WireColor,
} from '@digital-lab/simulator'
import { useState } from 'react'
import { pinsOf, placeEnd, wireStart } from './wires/plugs'
import type { WirePiece } from './wires/WireView'

export function createPart(type: string, middle: Point): CircuitPart | null {
  const definition = findPart(type)
  if (!definition) return null
  const settings = defaultSettings(definition)
  return { id: crypto.randomUUID(), type, rotation: 0, settings, ...placeAround(definition, settings, middle) }
}

export function useCircuitEditor() {
  const [history, setHistory] = useState(() => startHistory(emptyCircuit))
  const [selection, setSelection] = useState<{ id: string | null; piece: WirePiece | null }>({ id: null, piece: null })
  const circuit = history.present
  const selected = circuit.parts.find((part) => part.id === selection.id) ?? null
  const selectedWire = circuit.wires.find((wire) => wire.id === selection.id) ?? null
  // Undo can bring back a wire with fewer bends than when it was selected
  const { piece } = selection
  const selectedPiece = piece && selectedWire && piece.index < selectedWire.corners.length + (piece.kind === 'segment' ? 1 : 0) ? piece : null

  const select = (id: string | null, piece: WirePiece | null = null) => setSelection({ id, piece })

  const change = (edit: (circuit: Circuit) => Circuit) => setHistory((old) => record(old, edit(old.present)))

  const wireColor = (from: PinRef, to?: PinRef): WireColor => {
    const colorAt = ({ partId, pin }: PinRef) => {
      const part = circuit.parts.find((other) => other.id === partId)
      return part && findPart(part.type)?.wireColors?.[pin]
    }
    return colorAt(from) ?? (to && colorAt(to)) ?? 'green'
  }

  return {
    circuit,
    selected,
    selectedWire,
    selectedPiece,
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
      const pins = pinsOf(circuit.parts)
      for (const { from, to, corners } of circuit.wires) {
        const ends = [from, to].flatMap((end) => placeEnd(pins, end) ?? [])
        for (const { x, y } of [...ends, ...ends.map(wireStart), ...corners]) all.push({ left: x, top: y, right: x, bottom: y })
      }
      if (!all.length) return null
      return {
        left: Math.min(...all.map((box) => box.left)),
        top: Math.min(...all.map((box) => box.top)),
        right: Math.max(...all.map((box) => box.right)),
        bottom: Math.max(...all.map((box) => box.bottom)),
      }
    },

    add(part: CircuitPart) {
      let { x, y } = part
      while (circuit.parts.some((other) => other.x === x && other.y === y)) {
        x += 32
        y += 32
      }
      change((old) => addPart(old, { ...part, x, y }))
      select(part.id)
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

    wireColor,

    connect(from: PinRef, to: PinRef, corners: Point[]) {
      if (!canConnect(circuit, from, to)) return
      const id = crypto.randomUUID()
      change((old) => addWire(old, { id, from, to, corners, color: wireColor(from, to) }))
    },

    changeWire(id: string, changes: Partial<Pick<Wire, 'corners' | 'color'>>) {
      change((old) => updateWire(old, id, changes))
    },

    movePlug(id: string, end: 'from' | 'to', to: WireEnd) {
      change((old) => movePlug(old, id, end, to))
    },

    /** Removes the selected part, bend or stretch of wire. A straight wire goes as a whole. */
    removeSelected() {
      if (selected) change((old) => removePart(old, selected.id))
      if (!selectedWire) return
      const { id, corners } = selectedWire
      if (!selectedPiece || !corners.length) {
        change((old) => removeWire(old, id))
        return
      }
      const { kind, index } = selectedPiece
      const left = kind === 'corner' ? corners.toSpliced(index, 1) : withoutSegment(corners, index)
      change((old) => updateWire(old, id, { corners: left }))
      select(id)
    },

    removeSelectedWire() {
      if (selectedWire) change((old) => removeWire(old, selectedWire.id))
    },
  }
}
