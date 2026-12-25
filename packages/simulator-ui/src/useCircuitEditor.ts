import { boundsOf, centerOf, contactsOf, defaultSettings, findPart, flipInPlace, placeAround, rotateInPlace, snap, withPluggedIn, type Point } from '@digital-lab/parts'
import {
  addPart,
  addWire,
  canConnect,
  movePlug,
  moveTogether,
  record,
  redo,
  removePart,
  removeTogether,
  removeWire,
  rotateTogether,
  samePin,
  startHistory,
  undo,
  updatePart,
  updateWire,
  wireAt,
  withoutSegment,
  type Circuit,
  type CircuitPart,
  type PinRef,
  type Wire,
  type WireEnd,
  type WireColor,
} from '@digital-lab/simulator'
import { useMemo, useState } from 'react'
import { pinsOf, placeEnd, wireStart } from './wires/plugs'
import { pullAlong, type WireTip } from './wires/pull'
import type { WirePiece } from './wires/WireView'

export function createPart(type: string, middle: Point, rotation = 0, changed: CircuitPart['settings'] = {}): CircuitPart | null {
  const definition = findPart(type)
  if (!definition) return null
  const settings = { ...defaultSettings(definition), ...changed }
  return { id: crypto.randomUUID(), type, rotation, settings, ...placeAround(definition, settings, middle, rotation) }
}

export function useCircuitEditor(saved: Circuit) {
  const [history, setHistory] = useState(() => startHistory(saved))
  const [selection, setSelection] = useState<{ ids: string[]; piece: WirePiece | null; pulled: WireTip[] }>({ ids: [], piece: null, pulled: [] })
  const circuit = history.present
  // Undo can take away something that was selected
  const selectedIds = selection.ids.filter((id) => [...circuit.parts, ...circuit.wires].some((item) => item.id === id))
  const onlyId = selectedIds.length === 1 ? selectedIds[0] : null
  const selected = circuit.parts.find((part) => part.id === onlyId) ?? null
  const selectedWire = circuit.wires.find((wire) => wire.id === onlyId) ?? null
  // Undo can bring back a wire with fewer bends than when it was selected
  const { piece } = selection
  const selectedPiece = piece && selectedWire && piece.index < selectedWire.corners.length + (piece.kind === 'segment' ? 1 : 0) ? piece : null

  const select = (id: string | null, piece: WirePiece | null = null) =>
    setSelection({ ids: id ? [id] : [], piece, pulled: [] })

  const change = (edit: (circuit: Circuit) => Circuit) => setHistory((old) => record(old, edit(old.present)))

  const wireColor = (from: PinRef, to?: PinRef): WireColor => {
    const colorAt = ({ partId, pin }: PinRef) => {
      const part = circuit.parts.find((other) => other.id === partId)
      return part && findPart(part.type)?.wireColors?.[pin]
    }
    return colorAt(from) ?? (to && colorAt(to)) ?? 'green'
  }

  const boundsAround = (parts: CircuitPart[], wires: Wire[], pluggedInto = circuit.parts) => {
    const all = parts.flatMap((part) => {
      const definition = findPart(part.type)
      return definition ? [boundsOf(definition, part.settings, part)] : []
    })
    const pins = pinsOf(pluggedInto)
    for (const { from, to, corners } of wires) {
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
  }

  const contacts = useMemo(() => contactsOf(circuit.parts), [circuit])
  const isTaken = (pin: PinRef) => !!wireAt(circuit, pin) || contacts.flat().some((other) => samePin(other, pin))

  return {
    circuit,
    isTaken,
    selectedIds,
    selected,
    selectedWire,
    selectedPiece,
    select,
    pulledTips: selection.pulled,
    /** `pulled` are plugs that come out when all of this moves. */
    selectMany: (ids: string[], pulled: WireTip[] = []) =>
      setSelection((old) => ({ ids, piece: null, pulled: [...old.pulled, ...pulled].filter(({ wireId }) => ids.includes(wireId)) })),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => setHistory(undo),
    redo: () => setHistory(redo),

    bounds: () => boundsAround(circuit.parts, circuit.wires),
    boundsOf: ({ parts, wires }: Circuit) => boundsAround(parts, wires, parts),

    addAll({ parts, wires }: Circuit) {
      change((old) => ({ parts: [...old.parts, ...parts], wires: [...old.wires, ...wires] }))
      setSelection({ ids: [...parts, ...wires].map(({ id }) => id), piece: null, pulled: [] })
    },

    /** A whole other circuit. Undo brings the old one back. */
    replace(next: Circuit) {
      change(() => next)
      select(null)
    },

    removeAll(ids: string[]) {
      change((old) => removeTogether(old, ids))
    },

    add(part: CircuitPart) {
      let { x, y } = part
      while (circuit.parts.some((other) => other.type === part.type && other.x === x && other.y === y)) {
        x += 32
        y += 32
      }
      change((old) => addPart(old, { ...part, x, y }))
      select(part.id)
    },

    move(ids: string[], by: Point) {
      change((old) => pullAlong(old, ids, selection.pulled, (loose, all) => moveTogether(loose, all, by)))
    },

    rotateSelected() {
      const turning = withPluggedIn(circuit.parts, selectedIds)
      if (turning.length > 1) {
        const isSelected = ({ id }: { id: string }) => selectedIds.includes(id)
        const box = boundsAround(circuit.parts.filter(isSelected), circuit.parts.some(isSelected) ? [] : circuit.wires.filter(isSelected))
        if (!box) return
        const center = { x: snap((box.left + box.right) / 2), y: snap((box.top + box.bottom) / 2) }
        change((old) => pullAlong(old, selectedIds, selection.pulled, (loose, all) => rotateTogether(loose, all, center)))
        return
      }
      const definition = selected && findPart(selected.type)
      if (!definition) return
      const place = rotateInPlace(selected, centerOf(definition, selected.settings))
      change((old) => updatePart(old, selected.id, place))
    },

    /** Only for a single part that can be mirrored. */
    flipSelected() {
      const definition = selected && findPart(selected.type)
      if (!selected || !definition?.flips) return
      const flipped = flipInPlace(definition, selected)
      change((old) => updatePart(old, selected.id, flipped))
    },

    changeSettings(id: string, changes: CircuitPart['settings']) {
      const part = circuit.parts.find((other) => other.id === id)
      if (!part || Object.entries(changes).every(([key, value]) => part.settings[key] === value)) return
      change((old) => updatePart(old, id, { settings: { ...part.settings, ...changes } }))
    },

    /** Clicking a part while the simulation runs. */
    press(part: CircuitPart) {
      const pressed = findPart(part.type)?.press?.(part.settings)
      if (pressed) change((old) => updatePart(old, part.id, { settings: { ...part.settings, ...pressed } }))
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

    /** Removes what is selected: parts, a bend or a stretch of wire. A straight wire goes as a whole. */
    removeSelected() {
      if (selectedIds.length > 1) change((old) => removeTogether(old, selectedIds))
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
