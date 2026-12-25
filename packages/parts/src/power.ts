import { average, solve, type Circuit, type CircuitPart, type Currents, type PinStates } from '@digital-lab/simulator'
import { contactsOf } from './plugged'
import { electricsOf } from './registry'

/** By part id: what the code of a board does to its pins. */
export type BoardPins = Record<string, PinStates>

/**
 * Currents in a circuit with running boards. A dimmed pin really turns on and off very fast,
 * so this looks at every moment of one round and takes the average.
 */
export function currentsOf(circuit: Circuit, boards: BoardPins = {}, works: (part: CircuitPart) => boolean = () => true): Currents {
  const contacts = contactsOf(circuit.parts)
  const levels = Object.values(boards).flatMap((pins) => Object.values(pins).map(({ level }) => level))
  const moments = [...new Set([0, ...levels, 1])].sort((a, b) => a - b)
  return average(
    moments.slice(1).map((end, index) => {
      const start = moments[index]
      const pinsNow = (pins: PinStates): PinStates =>
        Object.fromEntries(Object.entries(pins).map(([id, pin]) => [id, { ...pin, level: pin.level > start ? 1 : 0 }]))
      const elements = (part: CircuitPart) => (works(part) ? electricsOf(part, boards[part.id] && pinsNow(boards[part.id])) : [])
      return { weight: end - start, currents: solve(circuit, elements, contacts) }
    }),
  )
}
