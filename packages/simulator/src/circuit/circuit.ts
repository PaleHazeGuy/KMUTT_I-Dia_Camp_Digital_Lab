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

export const WIRE_COLORS = ['red', 'black', 'green', 'blue', 'yellow', 'orange'] as const
export type WireColor = (typeof WIRE_COLORS)[number]

export interface Wire {
  id: string
  from: PinRef
  to: PinRef
  /** Bends between the two ends, in canvas units. */
  corners: { x: number; y: number }[]
  color: WireColor
}

export interface Circuit {
  parts: CircuitPart[]
  wires: Wire[]
}

export const emptyCircuit: Circuit = { parts: [], wires: [] }

export const samePin = (a: PinRef, b: PinRef) => a.partId === b.partId && a.pin === b.pin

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
  wires: circuit.wires.filter((wire) => wire.from.partId !== id && wire.to.partId !== id),
})

/** The wire plugged into a pin. Like on a real one, there is only room for one. */
export const wireAt = (circuit: Circuit, pin: PinRef) =>
  circuit.wires.find((wire) => samePin(wire.from, pin) || samePin(wire.to, pin))

export const canConnect = (circuit: Circuit, a: PinRef, b: PinRef) =>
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

export const removeWire = (circuit: Circuit, id: string): Circuit => ({
  ...circuit,
  wires: circuit.wires.filter((wire) => wire.id !== id),
})

/** Corners left after taking out a stretch of wire. Its neighbors join up. */
export const withoutSegment = (corners: Wire['corners'], segment: number) =>
  corners.filter((_, index) => index !== segment - 1 && index !== segment)
