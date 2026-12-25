export interface CircuitPart {
  id: string
  type: string
  x: number
  y: number
  /** Quarter turns clockwise, 0 to 3. */
  rotation: number
  settings: Record<string, string>
}

export interface Circuit {
  parts: CircuitPart[]
}

export const emptyCircuit: Circuit = { parts: [] }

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

export const removePart = (circuit: Circuit, id: string): Circuit => ({
  ...circuit,
  parts: circuit.parts.filter((part) => part.id !== id),
})
