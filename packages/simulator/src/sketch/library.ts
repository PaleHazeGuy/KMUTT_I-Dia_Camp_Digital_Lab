import { PIN_COUNT } from './board'
import type { Machine } from './machine'
import type { NumberType, Type, Value } from './types'

/**
 * Everything a sketch can use without writing it itself.
 * To add a function: add it here, and describe it in `functions` in the UI's dictionary.
 */
export interface LibraryFunction {
  takes: (Type | 'number')[]
  /** How many of the last ones can be left out. */
  optional?: number
  /** `same` is the type of the biggest argument, like for max(). */
  returns: Type | 'same'
  run: (machine: Machine, args: Value[]) => Value | void
}

/** For functions that only calculate something. */
const math = (count: number, returns: Type | 'same', run: (...values: number[]) => number): LibraryFunction => ({
  takes: Array<'number'>(count).fill('number'),
  returns,
  run: (_, args) => run(...(args as number[])),
})

const checkPin = (machine: Machine, pin: number) => (pin >= 0 && pin < PIN_COUNT ? pin : machine.fail('noSuchPin', String(pin)))

export const FUNCTIONS: Record<string, LibraryFunction> = {
  pinMode: {
    takes: ['int', 'byte'],
    returns: 'void',
    run(machine, [pin, mode]) {
      machine.board.setMode(checkPin(machine, pin as number), (['input', 'output', 'pullup'] as const)[mode as number] ?? 'output', machine.time)
    },
  },
  digitalWrite: {
    takes: ['int', 'byte'],
    returns: 'void',
    run: (machine, [pin, value]) => machine.board.digitalWrite(checkPin(machine, pin as number), !!value, machine.time),
  },
  digitalRead: {
    takes: ['int'],
    returns: 'int',
    run: (machine, [pin]) => (machine.board.digitalRead(checkPin(machine, pin as number), machine.time) ? 1 : 0),
  },
  analogWrite: {
    takes: ['int', 'int'],
    returns: 'void',
    run: (machine, [pin, value]) => machine.board.analogWrite(checkPin(machine, pin as number), value as number, machine.time),
  },
  analogRead: {
    takes: ['int'],
    returns: 'int',
    run(machine, [pin]) {
      // analogRead(0) means A0
      const analog = (pin as number) < 6 ? (pin as number) + 14 : (pin as number)
      if (analog < 14) machine.fail('noSuchPin', `A${pin}`)
      return machine.board.analogRead(checkPin(machine, analog), machine.time)
    },
  },
  delay: { takes: ['ulong'], returns: 'void', run: (machine, [time]) => machine.wait((time as number) * 1000) },
  delayMicroseconds: { takes: ['uint'], returns: 'void', run: (machine, [time]) => machine.wait(time as number) },
  millis: { takes: [], returns: 'ulong', run: (machine) => Math.floor(machine.time / 1000) },
  micros: { takes: [], returns: 'ulong', run: (machine) => Math.floor(machine.time) },
  random: {
    takes: ['long', 'long'],
    optional: 1,
    returns: 'long',
    run(_, [first, second]) {
      const [low, high] = second === undefined ? [0, first as number] : [first as number, second as number]
      return high <= low ? low : low + Math.floor(Math.random() * (high - low))
    },
  },
  randomSeed: { takes: ['ulong'], returns: 'void', run: () => {} },
  map: {
    takes: ['long', 'long', 'long', 'long', 'long'],
    returns: 'long',
    run(machine, args) {
      const [value, fromLow, fromHigh, toLow, toHigh] = args as number[]
      if (fromHigh === fromLow) machine.fail('divideByZero')
      return Math.trunc(((value - fromLow) * (toHigh - toLow)) / (fromHigh - fromLow)) + toLow
    },
  },
  constrain: math(3, 'same', (value, low, high) => (value < low ? low : value > high ? high : value)),
  min: math(2, 'same', Math.min),
  max: math(2, 'same', Math.max),
  abs: math(1, 'same', Math.abs),
  round: math(1, 'long', (value) => Math.sign(value) * Math.round(Math.abs(value))),
  floor: math(1, 'float', Math.floor),
  ceil: math(1, 'float', Math.ceil),
  sqrt: math(1, 'float', Math.sqrt),
  pow: math(2, 'float', Math.pow),
  sin: math(1, 'float', Math.sin),
  cos: math(1, 'float', Math.cos),
  tan: math(1, 'float', Math.tan),
}

/** Real Arduino functions we know about but can't run. */
export const LATER = ['tone', 'noTone', 'pulseIn', 'attachInterrupt', 'detachInterrupt', 'shiftOut', 'shiftIn', 'analogReference']

export const CONSTANTS: Record<string, { value: number; type: NumberType }> = {
  HIGH: { value: 1, type: 'int' },
  LOW: { value: 0, type: 'int' },
  INPUT: { value: 0, type: 'int' },
  OUTPUT: { value: 1, type: 'int' },
  INPUT_PULLUP: { value: 2, type: 'int' },
  LED_BUILTIN: { value: 13, type: 'int' },
  true: { value: 1, type: 'bool' },
  false: { value: 0, type: 'bool' },
  PI: { value: Math.fround(Math.PI), type: 'float' },
  BIN: { value: 2, type: 'int' },
  OCT: { value: 8, type: 'int' },
  DEC: { value: 10, type: 'int' },
  HEX: { value: 16, type: 'int' },
  ...Object.fromEntries(Array.from({ length: 6 }, (_, index) => [`A${index}`, { value: 14 + index, type: 'int' as const }])),
}

/** How print() shows a value. `format` is a base like HEX, or the decimals of a float. */
export function show(value: Value, type: Type, format?: number): string {
  if (typeof value !== 'number') return String(value)
  if (type === 'float') return value.toFixed(Math.min(20, Math.max(0, format ?? 2)))
  if (type === 'char' && format === undefined) return String.fromCharCode(value)
  const base = format && format >= 2 && format <= 36 ? format : 10
  return (base === 10 ? value : value >>> 0).toString(base).toUpperCase()
}

const print =
  (end: string): LibraryFunction['run'] =>
  (machine, [text]) => {
    const { board } = machine
    board.printed += `${text}${end}`
    // Sending takes time, and this also keeps a loop without a delay from flooding the page
    machine.wait((`${text}${end}`.length * 10_000_000) / (board.baud || 9600))
  }

/** What comes after `Serial.`. print and println get their value as text already. */
export const SERIAL: Record<string, LibraryFunction> = {
  begin: {
    takes: ['ulong'],
    returns: 'void',
    run(machine, [baud]) {
      machine.board.baud = baud as number
    },
  },
  print: { takes: ['String'], returns: 'void', run: print('') },
  println: { takes: ['String'], returns: 'void', run: print('\n') },
  flush: { takes: [], returns: 'void', run: () => {} },
}

/** What comes after the `.` of a String. The text itself is the first argument. */
export const STRING: Record<string, LibraryFunction> = {
  length: { takes: [], returns: 'uint', run: (_, [text]) => (text as string).length },
  toInt: { takes: [], returns: 'long', run: (_, [text]) => parseInt(text as string, 10) || 0 },
  toFloat: { takes: [], returns: 'float', run: (_, [text]) => parseFloat(text as string) || 0 },
  charAt: { takes: ['uint'], returns: 'char', run: (_, [text, at]) => (text as string).charCodeAt(at as number) || 0 },
  indexOf: { takes: ['String'], returns: 'int', run: (_, [text, part]) => (text as string).indexOf(part as string) },
  equals: { takes: ['String'], returns: 'bool', run: (_, [text, other]) => (text === other ? 1 : 0) },
  substring: {
    takes: ['uint', 'uint'],
    optional: 1,
    returns: 'String',
    run: (_, [text, from, to]) => (text as string).slice(from as number, to as number | undefined),
  },
}
