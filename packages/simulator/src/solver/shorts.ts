import { isPlugged, type Circuit, type PinRef } from '../circuit/circuit'
import type { Currents } from './solve'

/** Where a short circuit is: in a wire, or between two joined pins. */
export type ShortSpot = { wireId: string } | Currents['strips'][number]

/** Amps. A short circuit carries far more than this, normal parts far less. */
const HUGE = 0.5

/** Follows the short from one power pin to another and picks the middle of it, which is where the two sides meet. */
export function findShortSpot(
  circuit: Circuit,
  currents: Currents,
  contacts: [PinRef, PinRef][],
  start: PinRef,
  end: PinRef,
): ShortSpot | null {
  const key = ({ partId, pin }: PinRef) => `${partId} ${pin}`
  const links: { a: string; b: string; spot?: ShortSpot }[] = contacts.map(([a, b]) => ({ a: key(a), b: key(b) }))
  for (const { id, from, to } of circuit.wires)
    if (isPlugged(from) && isPlugged(to) && Math.abs(currents.wires[id] ?? 0) > HUGE)
      links.push({ a: key(from), b: key(to), spot: { wireId: id } })
  for (const strip of currents.strips) {
    const { partId, from, to, amps } = strip
    if (Math.abs(amps) > HUGE) links.push({ a: key({ partId, pin: from }), b: key({ partId, pin: to }), spot: strip.hidden ? undefined : strip })
  }

  const paths = new Map<string, ShortSpot[]>([[key(start), []]])
  for (const [pin, path] of paths) {
    if (pin === key(end)) return path[Math.floor(path.length / 2)] ?? null
    for (const { a, b, spot } of links) {
      const next = a === pin ? b : b === pin ? a : null
      if (next && !paths.has(next)) paths.set(next, spot ? [...path, spot] : path)
    }
  }
  return null
}
