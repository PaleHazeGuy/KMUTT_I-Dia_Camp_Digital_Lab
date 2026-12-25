import { findPart, placePins, type PlacedPin, type Point } from '@digital-lab/parts'
import { isPlugged, samePin, type CircuitPart, type LooseEnd, type PinRef, type WireEnd } from '@digital-lab/simulator'

export interface CanvasPin extends PlacedPin {
  ref: PinRef
}

/** A jumper wire's connector is about 5 breadboard holes long. */
export const HOUSING = 80
const STRAIGHT = 12

export const pinsOf = (parts: CircuitPart[]): CanvasPin[] =>
  parts.flatMap((part) => {
    const definition = findPart(part.type)
    if (!definition) return []
    return placePins(definition, part.settings, part).map((pin) => ({ ...pin, ref: { partId: part.id, pin: pin.id } }))
  })

export const findPin = (pins: CanvasPin[], ref: PinRef) => pins.find((pin) => samePin(pin.ref, ref))

/** Where a wire end is, plugged in or not. */
export const placeEnd = (pins: CanvasPin[], end: WireEnd): LooseEnd | undefined => (isPlugged(end) ? findPin(pins, end) : end)

const along = (pin: LooseEnd, length: number): Point => ({
  x: pin.x + pin.out.x * length,
  y: pin.y + pin.out.y * length,
})

/** Legs get a long female connector, so the wire comes out at its far end. Holes get a short male one. */
export const plugFor = (pin: LooseEnd) => (pin.contact === 'male' ? 'female' : 'male')
export const wireExit = (pin: LooseEnd) => (plugFor(pin) === 'female' ? along(pin, HOUSING) : pin)
/** The first point where the wire is free to turn. */
export const wireStart = (pin: LooseEnd) => (plugFor(pin) === 'female' ? along(pin, HOUSING + STRAIGHT) : pin)
