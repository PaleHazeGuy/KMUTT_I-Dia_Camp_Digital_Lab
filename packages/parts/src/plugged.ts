import type { CircuitPart, PinRef } from '@digital-lab/simulator'
import { placePins, type PlacedPin } from './layout'
import { findPart } from './registry'

/** How far off a leg may be and still go into the hole. */
const SLACK = 2

/** Every leg that sits in the hole of another part, as [leg, hole]. */
export function contactsOf(parts: CircuitPart[]): [PinRef, PinRef][] {
  const legs: (PlacedPin & { partId: string })[] = []
  const holes: typeof legs = []
  for (const part of parts) {
    const definition = findPart(part.type)
    if (!definition) continue
    const pins = placePins(definition, part.settings, part).map((pin) => ({ ...pin, partId: part.id }))
    ;(definition.contact === 'male' ? legs : holes).push(...pins)
  }
  return legs.flatMap((leg) => {
    const hole = holes.find(({ x, y }) => Math.abs(x - leg.x) <= SLACK && Math.abs(y - leg.y) <= SLACK)
    return hole ? [[{ partId: leg.partId, pin: leg.id }, { partId: hole.partId, pin: hole.id }] as [PinRef, PinRef]] : []
  })
}

/** Moving a breadboard also moves what is plugged into it. */
export const withPluggedIn = (parts: CircuitPart[], ids: string[]): string[] => [
  ...new Set([...ids, ...contactsOf(parts).flatMap(([leg, hole]) => (ids.includes(hole.partId) ? leg.partId : []))]),
]
