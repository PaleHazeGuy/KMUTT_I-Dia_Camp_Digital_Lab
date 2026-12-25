import { isPlugged, type Circuit, type LooseEnd, type PinRef, type WireEnd } from './circuit'
import { moveTogether } from './group'

/**
 * Takes a copy of some parts and wires. Wires between two of the parts always come along.
 * A selected wire that was plugged in somewhere else gets a loose end there.
 */
export function copyTogether(circuit: Circuit, ids: string[], placeOf: (pin: PinRef) => LooseEnd | undefined): Circuit {
  const parts = circuit.parts.filter(({ id }) => ids.includes(id))
  const comesAlong = (end: WireEnd) => isPlugged(end) && parts.some(({ id }) => id === end.partId)
  const copyEnd = (end: WireEnd) => (!isPlugged(end) || comesAlong(end) ? end : placeOf(end))
  const wires = circuit.wires.flatMap((wire) => {
    if (!ids.includes(wire.id) && !(comesAlong(wire.from) && comesAlong(wire.to))) return []
    const [from, to] = [copyEnd(wire.from), copyEnd(wire.to)]
    return from && to ? [{ ...wire, from, to }] : []
  })
  return { parts, wires }
}

/** The same parts and wires again, moved a bit and with ids of their own. `ids` goes from old to new. */
export function duplicate(copied: Circuit, by: { x: number; y: number }, newId: () => string) {
  const ids = Object.fromEntries([...copied.parts, ...copied.wires].map(({ id }) => [id, newId()]))
  const { parts, wires } = moveTogether(copied, Object.keys(ids), by)
  const rename = (end: WireEnd) => (isPlugged(end) ? { ...end, partId: ids[end.partId] } : end)
  const circuit: Circuit = {
    parts: parts.map((part) => ({ ...part, id: ids[part.id] })),
    wires: wires.map((wire) => ({ ...wire, id: ids[wire.id], from: rename(wire.from), to: rename(wire.to) })),
  }
  return { circuit, ids }
}
