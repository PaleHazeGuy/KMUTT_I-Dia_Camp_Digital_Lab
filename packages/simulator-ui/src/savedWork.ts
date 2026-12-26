import { defaultSettings, findPart } from '@digital-lab/parts'
import { emptyCircuit, isPlugged, WIRE_COLORS, type Circuit, type CircuitPart, type Wire, type WireEnd } from '@digital-lab/simulator'

/** Everyone with a name gets their own, so the next student on a camp PC starts empty. */
const keyOf = (owner?: string) => (owner ? `digital-lab-work-${owner}` : 'digital-lab-work')

export interface Work {
  circuit: Circuit
  /** The code of each board that was changed, by part id. */
  codes: Record<string, string>
}

/** Saved work can be older than the app, so parts, pins and settings that no longer exist are left out. null when it is something else. */
export function parseWork(saved: string | null): Work | null {
  try {
    const { circuit, codes } = JSON.parse(saved!) as Work
    const parts = circuit.parts.flatMap((part): CircuitPart[] => {
      const definition = findPart(part.type)
      if (!definition || ![part.x, part.y, part.rotation].every(Number.isFinite)) return []
      const settings = { ...defaultSettings(definition), ...part.settings }
      for (const { key, options, default: first } of definition.settings ?? []) if (!options.includes(settings[key])) settings[key] = first
      return [{ ...part, settings }]
    })
    const exists = (end: WireEnd) => {
      if (!isPlugged(end)) return [end.x, end.y, end.out.x, end.out.y].every(Number.isFinite)
      const part = parts.find(({ id }) => id === end.partId)
      return !!part && findPart(part.type)!.pins.includes(end.pin)
    }
    const wires = circuit.wires.filter(
      ({ from, to, corners, color }: Wire) => exists(from) && exists(to) && WIRE_COLORS.includes(color) && Array.isArray(corners) && corners.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
    )
    return { circuit: { parts, wires }, codes: Object.fromEntries(Object.entries(codes ?? {}).filter(([, code]) => typeof code === 'string')) }
  } catch {
    return null
  }
}

export const readWork = (saved: string | null): Work => parseWork(saved) ?? { circuit: emptyCircuit, codes: {} }

/** The same text for a file and for the browser. */
export function packWork({ circuit, codes }: Work) {
  // Code of deleted boards is only kept for undo, and undo is gone after a refresh
  const used = Object.fromEntries(Object.entries(codes).filter(([id]) => circuit.parts.some((part) => part.id === id)))
  return JSON.stringify({ app: 'digital-lab', version: 1, circuit, codes: used })
}

export function loadWork(owner?: string): Work {
  try {
    return readWork(localStorage.getItem(keyOf(owner)))
  } catch {
    return readWork(null)
  }
}

export function saveWork(work: Work, owner?: string) {
  try {
    localStorage.setItem(keyOf(owner), packWork(work))
  } catch {
    // The browser does not allow saving, or is full. The app still works
  }
}
