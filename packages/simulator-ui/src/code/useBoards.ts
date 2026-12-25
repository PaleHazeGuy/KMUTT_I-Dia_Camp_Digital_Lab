import { findPart } from '@digital-lab/parts'
import { Board, compile, Machine, type Circuit, type Currents, type PinStates, type Problem } from '@digital-lab/simulator'
import { useEffect, useRef, useState } from 'react'
import type { Sketches } from './useSketches'

/** Milliseconds between two looks at the pins. Fast enough for the eye, and easy on slow computers. */
const LOOK_EVERY = 33
/** After a hiccup, like switching tabs, the code continues where it was instead of catching up. */
const LONGEST_FRAME = 50
const MAX_PRINTED = 5000

export interface BoardState {
  pins: PinStates
  printed: string
  /** Pins the code reads while nothing is connected to them. */
  floating: string[]
  /** What stopped the code while it ran. */
  problem: Problem | null
}

/** Runs the code of every board in the circuit. */
export function useBoards(circuit: Circuit, sketches: Sketches, running: boolean, burnt: string[]) {
  const [states, setStates] = useState<Record<string, BoardState>>({})
  /** The voltages in the circuit right now, for reading pins. */
  const measured = useRef<Pick<Currents, 'volts' | 'groups'>>({ volts: {}, groups: {} })
  const boards = circuit.parts.flatMap((part) => {
    const board = findPart(part.type)?.board
    return board && !burnt.includes(part.id) ? [{ id: part.id, ...board, code: sketches.checked(part) }] : []
  })
  const latest = useRef(boards)
  useEffect(() => {
    latest.current = boards
  })

  const machines = useRef(new Map<string, { code: string; machine: Machine | null; printed: string }>())
  const active = running && boards.length > 0
  useEffect(() => {
    if (!active) return
    const all = machines.current
    all.clear()
    let last = performance.now()
    let looked = 0
    let shown = ''

    const start = ({ id, ground, power, code }: (typeof boards)[number]) => {
      const { program } = compile(code)
      const board = new Board((pin) => {
        const [at, groups] = [measured.current.volts[id], measured.current.groups[id]]
        if (!at) return 0
        if (groups[pin] !== groups[ground]) return null
        // Like on the chip, everything is compared with the voltage of the board itself
        const full = at[power] - at[ground]
        return full > 0 ? ((at[pin] - at[ground]) / full) * 5 : 0
      })
      all.set(id, { code, machine: program && new Machine(program, board), printed: '' })
    }

    const look = () => {
      const next = Object.fromEntries(
        [...all].flatMap(([id, running]) => {
          const { machine } = running
          if (!machine) return []
          const { board, problem } = machine
          running.printed = (running.printed + board.printed).slice(-MAX_PRINTED)
          board.printed = ''
          return [[id, { pins: board.look(machine.time), printed: running.printed, floating: board.floating, problem }]]
        }),
      )
      const text = JSON.stringify(next)
      if (text !== shown) setStates(next)
      shown = text
    }

    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(LONGEST_FRAME, Math.max(0, now - last))
      last = now
      for (const board of latest.current) {
        const { id, code } = board
        // New code starts from the beginning, like after an upload
        if (all.get(id)?.code !== code) start(board)
        all.get(id)!.machine?.run(elapsed * 1000)
      }
      for (const id of all.keys()) if (!latest.current.some((board) => board.id === id)) all.delete(id)
      if (now - looked >= LOOK_EVERY) {
        looked = now
        look()
      }
      frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      setStates({})
    }
  }, [active])

  const clearPrinted = (id: string) => {
    const board = machines.current.get(id)
    if (board) board.printed = ''
  }

  return { states, measured, clearPrinted }
}
