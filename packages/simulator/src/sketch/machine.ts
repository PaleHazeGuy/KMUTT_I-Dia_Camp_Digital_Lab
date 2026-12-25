import type { Board } from './board'
import { SketchError, type Place, type Problem } from './problem'
import type { Value } from './types'

/** One tiny step of a sketch. It works on the values on top of the stack. */
export type Step = (machine: Machine) => void

export interface Program {
  steps: Step[]
  /** Where in the code each step comes from. */
  places: Place[]
  globals: number
}

/** Microseconds. Roughly what a step takes on a real board. */
const STEP_TIME = 0.5
const MAX_CALLS = 200

/** Runs a sketch a little at a time, so it can wait in a delay() without freezing the page. */
export class Machine {
  readonly stack: Value[] = []
  readonly globals: Value[]
  locals: Value[] = []
  /** The next step. */
  at = 0
  /** Microseconds since the board started. */
  time = 0
  problem: Problem | null = null
  private wakeAt = 0
  private calls: { at: number; locals: Value[] }[] = []

  constructor(
    private readonly program: Program,
    readonly board: Board,
  ) {
    this.globals = new Array<Value>(program.globals).fill(0)
  }

  push(value: Value) {
    this.stack.push(value)
  }

  pop<T extends Value = Value>(): T {
    return this.stack.pop() as T
  }

  wait(microseconds: number) {
    this.wakeAt = Math.max(this.time, this.wakeAt) + microseconds
  }

  call(at: number, locals: Value[]) {
    if (this.calls.length >= MAX_CALLS) this.fail('tooDeep')
    this.calls.push({ at: this.at, locals: this.locals })
    this.locals = locals
    this.at = at
  }

  leave() {
    const caller = this.calls.pop()!
    this.at = caller.at
    this.locals = caller.locals
  }

  fail(code: Problem['code'], name?: string, hint?: string): never {
    throw new SketchError(code, this.program.places[this.at - 1], name, hint)
  }

  /** Runs for this many microseconds of board time. */
  run(microseconds: number) {
    const end = this.time + microseconds
    const { steps } = this.program
    try {
      while (this.time < end && !this.problem) {
        if (this.wakeAt > this.time) {
          this.time = Math.min(this.wakeAt, end)
          continue
        }
        steps[this.at++](this)
        this.time += STEP_TIME
      }
    } catch (error) {
      if (!(error instanceof SketchError)) throw error
      this.problem = error.problem
    }
  }
}
