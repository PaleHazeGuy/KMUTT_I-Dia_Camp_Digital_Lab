import { contactsOf, currentsOf, electricsOf, findPart, type BoardPins } from '@digital-lab/parts'
import { findShortSpot, type Circuit, type CircuitPart, type Currents } from '@digital-lab/simulator'
import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { useBoards } from './code/useBoards'
import type { Sketches } from './code/useSketches'

/** Long enough to see what is going on before it breaks. */
const BURN_DELAY = 700
const BLOW_UP_DELAY = 1300
const NO_CURRENT: Currents = { parts: {}, into: {}, wires: {}, strips: [], volts: {}, groups: {} }

const isSource = (part: CircuitPart) => findPart(part.type)?.limit?.then === 'shorts'

const overloaded = (circuit: Circuit, currents: Currents) =>
  circuit.parts.filter(({ id, type }) => Math.abs(currents.parts[id] ?? 0) > (findPart(type)?.limit?.amps ?? Infinity))

/** Parts that got too much current, and what the boards did at that moment. */
interface Strain {
  circuit: Circuit
  ids: string[]
  pins: BoardPins
}

export function useSimulation(circuit: Circuit, sketches: Sketches) {
  const [running, setRunning] = useState(false)
  const [burnt, setBurnt] = useState<string[]>([])
  const [strain, setStrain] = useState<Strain | null>(null)
  const boards = useBoards(circuit, sketches, running, burnt)
  const { states, measured, clearPrinted } = boards
  const pins = useMemo(() => Object.fromEntries(Object.entries(states).map(([id, state]) => [id, state.pins])), [states])

  const simulate = useCallback(
    (circuit: Circuit) => (running ? currentsOf(circuit, pins, (part) => !burnt.includes(part.id)) : NO_CURRENT),
    [running, burnt, pins],
  )

  const currents = useMemo(() => simulate(circuit), [simulate, circuit])
  useEffect(() => {
    measured.current = currents
  }, [measured, currents])

  // Code can turn the current off again right away, but the part still suffered.
  // So this remembers it until the circuit changes.
  const tooMuch = overloaded(circuit, currents).map(({ id }) => id)
  const known = strain?.circuit === circuit ? strain.ids : []
  if (tooMuch.some((id) => !known.includes(id))) setStrain({ circuit, ids: [...new Set([...known, ...tooMuch])], pins })
  const strained = running ? circuit.parts.filter(({ id }) => [...known, ...tooMuch].includes(id)) : []

  /** Also finds the short when it already blew up the battery, so you can see what to fix. */
  const shortPins = running && strain && strained.some(isSource) ? strain.pins : pins
  const findShort = useCallback(
    (circuit: Circuit) => {
      if (!running) return null
      const contacts = contactsOf(circuit.parts)
      const currents = currentsOf(circuit, shortPins, (part) => isSource(part) || !burnt.includes(part.id))
      const tooMuch = overloaded(circuit, currents).map(({ id }) => id)
      if (!tooMuch.length) return null
      const supplies = circuit.parts.flatMap((part) =>
        electricsOf(part, shortPins[part.id]).flatMap((it) =>
          it.kind === 'battery' ? [{ plus: { partId: part.id, pin: it.plus }, minus: { partId: part.id, pin: it.minus } }] : [],
        ),
      )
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
    [running, burnt, shortPins],
  )
  const hasShort = useMemo(() => !!findShort(circuit), [findShort, circuit])

  const breaking = strained.filter(({ id }) => !burnt.includes(id))
  useBreaking(breaking.filter((part) => !isSource(part)), BURN_DELAY, setBurnt)
  useBreaking(breaking.filter(isSource), BLOW_UP_DELAY, setBurnt)

  return {
    running,
    simulate,
    findShort,
    hasShort,
    burnt,
    /** By part id: what the code of each board is doing. */
    boards: states,
    clearPrinted,
    /** Power sources that are about to blow up. */
    shaking: breaking.filter(isSource).map(({ id }) => id),
    burntPart: circuit.parts.find(({ id }) => burnt.includes(id)) ?? null,
    toggle() {
      sketches.checkNow()
      setRunning(!running)
      setBurnt([])
      setStrain(null)
    },
    replaceBurnt() {
      setBurnt([])
      setStrain(null)
    },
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
