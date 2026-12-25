import { isPlugged, removePart, removeWire, type Circuit, type WireEnd } from './circuit'

interface Point {
  x: number
  y: number
}

/** Changes the place of some parts and wires. The bends of a wire come along when it is selected, or when both of its ends move. */
function place(circuit: Circuit, ids: string[], to: (point: Point) => Point, turns = 0): Circuit {
  const comesAlong = (wireId: string, end: WireEnd) => ids.includes(isPlugged(end) ? end.partId : wireId)
  const placeEnd = (wireId: string, end: WireEnd): WireEnd => {
    if (isPlugged(end) || !comesAlong(wireId, end)) return end
    return { ...end, ...to(end), out: turns ? { x: -end.out.y, y: end.out.x } : end.out }
  }
  return {
    parts: circuit.parts.map((part) =>
      ids.includes(part.id) ? { ...part, ...to(part), rotation: (part.rotation + turns) % 4 } : part,
    ),
    wires: circuit.wires.map((wire) => ({
      ...wire,
      from: placeEnd(wire.id, wire.from),
      to: placeEnd(wire.id, wire.to),
      corners: ids.includes(wire.id) || [wire.from, wire.to].every((end) => comesAlong(wire.id, end)) ? wire.corners.map(to) : wire.corners,
    })),
  }
}

const canMove = (circuit: Circuit, ids: string[]) =>
  circuit.parts.some(({ id }) => ids.includes(id)) ||
  circuit.wires.some(({ id, from, to }) => ids.includes(id) && !(isPlugged(from) && isPlugged(to)))

export const moveTogether = (circuit: Circuit, ids: string[], by: Point): Circuit =>
  (by.x || by.y) && canMove(circuit, ids)
    ? place(circuit, ids, ({ x, y }) => ({ x: x + by.x, y: y + by.y }))
    : circuit

/** A quarter turn clockwise around a point. */
export const rotateTogether = (circuit: Circuit, ids: string[], { x: cx, y: cy }: Point): Circuit =>
  canMove(circuit, ids) ? place(circuit, ids, ({ x, y }) => ({ x: cx + cy - y, y: cy - cx + x }), 1) : circuit

export const removeTogether = (circuit: Circuit, ids: string[]): Circuit =>
  ids.reduce((left, id) => removeWire(removePart(left, id), id), circuit)
