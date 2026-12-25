export interface CircuitPart {
  id: string
  type: string
  x: number
  y: number
  /** Quarter turns clockwise, 0 to 3. */
  rotation: number
  settings: Record<string, string>
}

export interface PinRef {
  partId: string
  pin: string
}

/** A wire end that is not plugged in. It keeps the plug it had and the way it pointed. */
export interface LooseEnd {
  x: number
  y: number
  out: { x: number; y: number }
  /** What the plug fits on. */
  contact: 'male' | 'female'
}

export type WireEnd = PinRef | LooseEnd

export const WIRE_COLORS = ['red', 'black', 'green', 'blue', 'yellow', 'orange'] as const
export type WireColor = (typeof WIRE_COLORS)[number]

export interface Wire {
  id: string
  from: WireEnd
  to: WireEnd
  /** Bends between the two ends, in canvas units. */
  corners: { x: number; y: number }[]
  color: WireColor
}

export interface Circuit {
  parts: CircuitPart[]
  wires: Wire[]
}

export const emptyCircuit: Circuit = { parts: [], wires: [] }

export const isPlugged = (end: WireEnd): end is PinRef => 'partId' in end

export const samePin = (a: WireEnd, b: WireEnd) =>
  isPlugged(a) && isPlugged(b) && a.partId === b.partId && a.pin === b.pin

export const addPart = (circuit: Circuit, part: CircuitPart): Circuit => ({
  ...circuit,
  parts: [...circuit.parts, part],
})

export const updatePart = (
  circuit: Circuit,
  id: string,
  changes: Partial<Omit<CircuitPart, 'id' | 'type'>>,
): Circuit => ({
  ...circuit,
  parts: circuit.parts.map((part) => (part.id === id ? { ...part, ...changes } : part)),
})

/** Also removes the wires attached to the part. */
export const removePart = (circuit: Circuit, id: string): Circuit => ({
  parts: circuit.parts.filter((part) => part.id !== id),
  wires: circuit.wires.filter(({ from, to }) => ![from, to].some((end) => isPlugged(end) && end.partId === id)),
})

/** The wire plugged into a pin. Like on a real one, there is only room for one. */
export const wireAt = (circuit: Circuit, pin: WireEnd) =>
  circuit.wires.find((wire) => samePin(wire.from, pin) || samePin(wire.to, pin))

export const canConnect = (circuit: Circuit, a: WireEnd, b: WireEnd) =>
  !samePin(a, b) && !wireAt(circuit, a) && !wireAt(circuit, b)

export const addWire = (circuit: Circuit, wire: Wire): Circuit =>
  canConnect(circuit, wire.from, wire.to) ? { ...circuit, wires: [...circuit.wires, wire] } : circuit

export const updateWire = (
  circuit: Circuit,
  id: string,
  changes: Partial<Pick<Wire, 'corners' | 'color'>>,
): Circuit => ({
  ...circuit,
  wires: circuit.wires.map((wire) => (wire.id === id ? { ...wire, ...changes } : wire)),
})

/** Pulls one end of a wire out, or puts it in another pin if that pin is free. */
export function movePlug(circuit: Circuit, id: string, end: 'from' | 'to', to: WireEnd): Circuit {
  if (wireAt(circuit, to)) return circuit
  return { ...circuit, wires: circuit.wires.map((wire) => (wire.id === id ? { ...wire, [end]: to } : wire)) }
}

export const removeWire = (circuit: Circuit, id: string): Circuit => ({
  ...circuit,
  wires: circuit.wires.filter((wire) => wire.id !== id),
})

/** Corners left after taking out a stretch of wire. Its neighbors join up. */
export const withoutSegment = (corners: Wire['corners'], segment: number) =>
  corners.filter((_, index) => index !== segment - 1 && index !== segment)
