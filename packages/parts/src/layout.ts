import { readDrawing } from './svg'
import type { PartDefinition, Settings } from './types'

export const GRID = 16

export interface Point {
  x: number
  y: number
}

export interface Placement extends Point {
  /** Quarter turns clockwise, 0 to 3. */
  rotation: number
}

export const snap = (value: number) => Math.round(value / GRID) * GRID

export function turn({ x, y }: Point, rotation: number): Point {
  switch (((rotation % 4) + 4) % 4) {
    case 1:
      return { x: -y, y: x }
    case 2:
      return { x: -x, y: -y }
    case 3:
      return { x: y, y: -x }
    default:
      return { x, y }
  }
}

/** Where the drawing and pins go, measured from the first pin. */
export function layoutOf(definition: PartDefinition, settings: Settings) {
  const drawing = readDrawing(definition.svg(settings))
  const at = (id: string) => {
    const terminal = drawing.terminals[id]
    if (!terminal) throw new Error(`${definition.type}: the SVG has no data-terminal="${id}"`)
    return terminal
  }
  const origin = at(definition.pins[0])
  const { scale } = definition
  const flipped = !!definition.flips && settings.flipped === 'yes'
  const mirror = flipped ? -1 : 1
  return {
    drawing,
    flipped,
    box: {
      x: (flipped ? origin.x - drawing.width : -origin.x) * scale,
      y: -origin.y * scale,
      width: drawing.width * scale,
      height: drawing.height * scale,
    },
    pins: definition.pins.map((id) => ({
      id,
      x: Math.round((at(id).x - origin.x) * scale) * mirror || 0,
      y: Math.round((at(id).y - origin.y) * scale),
    })),
  }
}

export interface PlacedPin extends Point {
  id: string
  contact: PartDefinition['contact']
  /** Points away from the part, the way a wire leaves the pin. */
  out: Point
  /** How far it is to the edge of the drawing on that side. */
  edge: number
}

/** Where each pin of a placed part is on the canvas. */
export function placePins(definition: PartDefinition, settings: Settings, place: Placement): PlacedPin[] {
  const { box, pins } = layoutOf(definition, settings)
  return pins.map((pin) => {
    const sides = [
      { gap: pin.y - box.y, out: { x: 0, y: -1 } },
      { gap: box.y + box.height - pin.y, out: { x: 0, y: 1 } },
      { gap: pin.x - box.x, out: { x: -1, y: 0 } },
      { gap: box.x + box.width - pin.x, out: { x: 1, y: 0 } },
    ]
    const nearest = sides.reduce((a, b) => (b.gap < a.gap ? b : a))
    const { x, y } = turn(pin, place.rotation)
    return {
      id: pin.id,
      contact: definition.contact,
      x: place.x + x,
      y: place.y + y,
      out: turn(nearest.out, place.rotation),
      edge: nearest.gap,
    }
  })
}

/** The area a placed part covers on the canvas. */
export function boundsOf(definition: PartDefinition, settings: Settings, place: Placement) {
  const { box } = layoutOf(definition, settings)
  const a = turn(box, place.rotation)
  const b = turn({ x: box.x + box.width, y: box.y + box.height }, place.rotation)
  return {
    left: place.x + Math.min(a.x, b.x),
    top: place.y + Math.min(a.y, b.y),
    right: place.x + Math.max(a.x, b.x),
    bottom: place.y + Math.max(a.y, b.y),
  }
}

export function centerOf(definition: PartDefinition, settings: Settings): Point {
  const { box } = layoutOf(definition, settings)
  return { x: snap(box.x + box.width / 2), y: snap(box.y + box.height / 2) }
}

/** Puts the middle of a new part at a point, with its first pin on the grid. */
export function placeAround(definition: PartDefinition, settings: Settings, middle: Point, rotation = 0): Point {
  const center = turn(centerOf(definition, settings), rotation)
  return { x: snap(middle.x) - center.x, y: snap(middle.y) - center.y }
}

/** Mirrors a part, with its legs in the same places as before. */
export function flipInPlace(definition: PartDefinition, part: Placement & { settings: Settings }) {
  const { pins, flipped } = layoutOf(definition, part.settings)
  const across = pins.map(({ x }) => x)
  const move = turn({ x: Math.min(...across) + Math.max(...across), y: 0 }, part.rotation)
  return { x: part.x + move.x, y: part.y + move.y, settings: { ...part.settings, flipped: flipped ? 'no' : 'yes' } }
}

/** Turns a part a quarter clockwise around its middle and keeps its first pin on the grid. */
export function rotateInPlace(place: Placement, center: Point): Placement {
  const rotation = (place.rotation + 1) % 4
  const before = turn(center, place.rotation)
  const after = turn(center, rotation)
  return { x: place.x + before.x - after.x, y: place.y + before.y - after.y, rotation }
}
