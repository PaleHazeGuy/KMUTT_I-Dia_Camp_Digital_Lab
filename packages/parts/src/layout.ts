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
  return {
    drawing,
    box: {
      x: -origin.x * scale,
      y: -origin.y * scale,
      width: drawing.width * scale,
      height: drawing.height * scale,
    },
    pins: definition.pins.map((id) => ({
      id,
      x: Math.round((at(id).x - origin.x) * scale),
      y: Math.round((at(id).y - origin.y) * scale),
    })),
  }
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

/** Turns a part a quarter clockwise around its middle and keeps its first pin on the grid. */
export function rotateInPlace(place: Placement, center: Point): Placement {
  const rotation = (place.rotation + 1) % 4
  const before = turn(center, place.rotation)
  const after = turn(center, rotation)
  return { x: place.x + before.x - after.x, y: place.y + before.y - after.y, rotation }
}
