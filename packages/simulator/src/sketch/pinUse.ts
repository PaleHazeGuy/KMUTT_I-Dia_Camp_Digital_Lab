import { Board, pinName, type PinStates } from './board'
import { compile } from './compile'
import { Machine } from './machine'

export interface PinUse {
  /** Pins the code turns on and off. */
  outputs: string[]
  /** Pins the code writes to without pinMode(pin, OUTPUT). */
  notOutputs: string[]
  /** Pins the code keeps reading. */
  inputs: string[]
  /** How the code left every pin. */
  pins: PinStates
}

/** Different every time, so buttons get pressed and knobs get turned. */
const READINGS = [0, 5, 2.5, 5, 1, 0, 4]
const STEP = 200_000
const LONGEST = 600e6
/** Milliseconds this may take on the computer. */
const PATIENCE = 60
/** One read can be for randomSeed(). */
const MANY_READS = 3

/** Tries the code without a circuit to see which pins it uses. null when it can't run here. */
export function pinUse(code: string): PinUse | null {
  const { program } = compile(code)
  if (!program) return null
  const reads = new Map<string, number>()
  let count = 0
  const board = new Board((pin) => {
    reads.set(pin, (reads.get(pin) ?? 0) + 1)
    return READINGS[count++ % READINGS.length]
  })
  const machine = new Machine(program, board)
  const end = performance.now() + PATIENCE
  while (machine.time < LONGEST && !machine.problem && performance.now() < end) machine.run(STEP)
  const written = [...board.written].map(pinName)
  return {
    outputs: written,
    notOutputs: [...board.writtenAsInput].map(pinName).filter((pin) => !written.includes(pin)),
    inputs: [...reads].flatMap(([pin, times]) => (times >= MANY_READS && !written.includes(pin) ? pin : [])),
    pins: board.look(machine.time),
  }
}
