import { contactsOf, electricsOf, findPart } from '@digital-lab/parts'
import { findShortSpot, solve, type Circuit, type CircuitPart, type Currents } from '@digital-lab/simulator'
import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'

/** Long enough to see what is going on before it breaks. */
const BURN_DELAY = 700
const BLOW_UP_DELAY = 1300
const NO_CURRENT: Currents = { parts: {}, wires: {}, strips: [] }

const isSource = (part: CircuitPart) => findPart(part.type)?.limit?.then === 'shorts'

const overloaded = (circuit: Circuit, currents: Currents) =>
  circuit.parts.filter(({ id, type }) => Math.abs(currents.parts[id] ?? 0) > (findPart(type)?.limit?.amps ?? Infinity))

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

  /** Also finds the short when it already blew up the battery, so you can see what to fix. */
  const findShort = useCallback(
    (circuit: Circuit) => {
      if (!running) return null
      const contacts = contactsOf(circuit.parts)
      const works = (part: CircuitPart) => isSource(part) || !burnt.includes(part.id)
      const currents = solve(circuit, (part) => (works(part) ? electricsOf(part) : []), contacts)
      const supplies = circuit.parts.flatMap((part) =>
        electricsOf(part).flatMap((it) =>
          it.kind === 'battery' ? [{ plus: { partId: part.id, pin: it.plus }, minus: { partId: part.id, pin: it.minus } }] : [],
        ),
      )
      const tooMuch = overloaded(circuit, currents).map(({ id }) => id)
      for (const supply of supplies.filter(({ plus }) => tooMuch.includes(plus.partId))) {
        // Mostly + to −, but joining 5V and 3.3V is a short circuit too
        const ends = [supply.minus, ...supplies.filter((other) => other !== supply).flatMap(({ plus, minus }) => [plus, minus])]
        for (const end of ends) {
          const spot = findShortSpot(circuit, currents, contacts, supply.plus, end)
          if (spot) return spot
        }
      }
      return null
    },
    [running, burnt],
  )

  const tooMuch = useMemo(() => overloaded(circuit, simulate(circuit)), [simulate, circuit])
  const hasShort = useMemo(() => !!findShort(circuit), [findShort, circuit])

  useBreaking(tooMuch.filter((part) => !isSource(part)), BURN_DELAY, setBurnt)
  useBreaking(tooMuch.filter(isSource), BLOW_UP_DELAY, setBurnt)

  return {
    running,
    simulate,
    findShort,
    hasShort,
    burnt,
    /** Power sources that are about to blow up. */
    shaking: tooMuch.filter(isSource).map(({ id }) => id),
    burntPart: circuit.parts.find(({ id }) => burnt.includes(id)) ?? null,
    toggle() {
      setRunning(!running)
      setBurnt([])
    },
    replaceBurnt: () => setBurnt([]),
  }
}

function useBreaking(parts: CircuitPart[], delay: number, setBurnt: Dispatch<SetStateAction<string[]>>) {
  const ids = parts.map(({ id }) => id).join(' ')
  useEffect(() => {
    if (!ids) return
    const timer = setTimeout(() => setBurnt((old) => [...old, ...ids.split(' ')]), delay)
    return () => clearTimeout(timer)
  }, [ids, delay, setBurnt])
}
