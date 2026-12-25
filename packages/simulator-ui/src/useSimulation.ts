import { contactsOf, electricsOf, findPart } from '@digital-lab/parts'
import { solve, type Circuit, type Currents } from '@digital-lab/simulator'
import { useCallback, useEffect, useMemo, useState } from 'react'

/** Long enough to see the LED light up before it burns out. */
const BURN_DELAY = 700
const NO_CURRENT: Currents = { parts: {}, wires: {}, strips: [] }

export function useSimulation(circuit: Circuit) {
  const [running, setRunning] = useState(false)
  const [burnt, setBurnt] = useState<string[]>([])

  const simulate = useCallback(
    (circuit: Circuit) => {
      if (!running) return NO_CURRENT
      return solve(circuit, (part) => (burnt.includes(part.id) ? [] : electricsOf(part)), contactsOf(circuit.parts))
    },
    [running, burnt],
  )
  const currents = useMemo(() => simulate(circuit), [simulate, circuit])

  const overloaded = (then: 'burns' | 'shorts') =>
    circuit.parts.filter(({ id, type }) => {
      const limit = findPart(type)?.limit
      return limit?.then === then && Math.abs(currents.parts[id] ?? 0) > limit.amps
    })

  const burning = overloaded('burns').map(({ id }) => id).join(' ')
  useEffect(() => {
    if (!burning) return
    const timer = setTimeout(() => setBurnt((old) => [...old, ...burning.split(' ')]), BURN_DELAY)
    return () => clearTimeout(timer)
  }, [burning])

  return {
    running,
    simulate,
    burnt,
    hasBurnt: circuit.parts.some(({ id }) => burnt.includes(id)),
    hasShort: overloaded('shorts').length > 0,
    toggle() {
      setRunning(!running)
      setBurnt([])
    },
    replaceBurnt: () => setBurnt([]),
  }
}
