import { contactsOf, withPluggedIn } from '@digital-lab/parts'
import { isPlugged, samePin, wireAt, type Circuit } from '@digital-lab/simulator'
import { pinsOf, placeEnd } from './plugs'

/** One end of a wire. */
export interface WireTip {
  wireId: string
  end: 'from' | 'to'
}

/**
 * Moves or turns what is selected. The tips in `pulled` come out of parts that stay behind,
 * and go into a free pin when they land right on one.
 */
export function pullAlong(circuit: Circuit, selected: string[], pulled: WireTip[], change: (circuit: Circuit, ids: string[]) => Circuit): Circuit {
  const ids = withPluggedIn(circuit.parts, selected)
  const oldPins = pinsOf(circuit.parts)
  const comesOut = pulled.filter(({ wireId, end }) => {
    const wire = circuit.wires.find(({ id }) => id === wireId)
    return wire && ids.includes(wireId) && isPlugged(wire[end]) && !ids.includes(wire[end].partId)
  })
  const loose: Circuit = {
    ...circuit,
    wires: circuit.wires.map((wire) =>
      comesOut.reduce((old, { wireId, end }) => {
        const place = wireId === wire.id && placeEnd(oldPins, wire[end])
        return place ? { ...old, [end]: { x: place.x, y: place.y, out: place.out, contact: place.contact } } : old
      }, wire),
    ),
  }
  const changed = change(loose, ids)
  if (changed === loose) return circuit

  const taken = contactsOf(changed.parts).flat()
  const free = pinsOf(changed.parts).filter(({ ref }) => !wireAt(changed, ref) && !taken.some((pin) => samePin(pin, ref)))
  return comesOut.reduce((now, { wireId, end }) => {
    const tip = now.wires.find(({ id }) => id === wireId)![end]
    if (isPlugged(tip)) return now
    const pin = free.find((pin) => pin.contact === tip.contact && Math.hypot(pin.x - tip.x, pin.y - tip.y) < 1)
    return pin ? { ...now, wires: now.wires.map((wire) => (wire.id === wireId ? { ...wire, [end]: pin.ref } : wire)) } : now
  }, changed)
}
