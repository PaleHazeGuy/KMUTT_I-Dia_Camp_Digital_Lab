import { isPlugged, pinUse, type Circuit, type CircuitPart, type PinRef, type PinState, type PinStates } from '@digital-lab/simulator'
import { contactsOf } from './plugged'
import { currentsOf } from './power'
import { electricsOf, findPart } from './registry'

/** Something in the circuit and the code that will not work, or can break a real board. */
export type Finding =
  | { kind: 'short' }
  /** Too much current through this part. */
  | { kind: 'burns'; partId: string }
  /** The code uses one pin, but the part is on another. */
  | { kind: 'otherPin'; partId: string; pin: string; used: string }
  | { kind: 'noPinMode'; pin: string }
  /** The code never uses the pin of this part. */
  | { kind: 'unused'; partId: string; pin: string }
  | { kind: 'nothingThere'; pin: string }
  /** It gets no current, even when its pin is on. */
  | { kind: 'neverLights'; partId: string; pin: string }

/** Less than this is not visible. */
const DARK = 0.0005
/** The Uno has its own light on this pin. */
const LIGHT_PIN = 'D13'
/** These also carry the messages over USB. */
const SERIAL_PINS = ['D0', 'D1']

const key = ({ partId, pin }: PinRef) => `${partId} ${pin}`
const isIo = (pin: string) => /^[AD]\d+$/.test(pin)

/** The parts that hang on a pin, straight or through a resistor. */
function partsOn(circuit: Circuit, board: CircuitPart, pin: string): string[] {
  const links = new Map<string, PinRef[]>()
  const link = (a: PinRef, b: PinRef) => {
    links.set(key(a), [...(links.get(key(a)) ?? []), b])
    links.set(key(b), [...(links.get(key(b)) ?? []), a])
  }
  for (const { from, to } of circuit.wires) if (isPlugged(from) && isPlugged(to)) link(from, to)
  for (const [leg, hole] of contactsOf(circuit.parts)) link(leg, hole)
  const others = circuit.parts.filter((part) => part !== board)
  for (const part of others)
    for (const element of electricsOf(part))
      if (element.kind === 'join') for (const other of element.pins.slice(1)) link({ partId: part.id, pin: element.pins[0] }, { partId: part.id, pin: other })

  const isPower = ({ partId, pin }: PinRef) => {
    const part = circuit.parts.find(({ id }) => id === partId)!
    if (findPart(part.type)?.board) return !isIo(pin)
    return electricsOf(part).some((element) => element.kind === 'battery')
  }
  const seen = new Set<string>()
  const found = new Set<string>()
  const visit = (start: PinRef) => {
    // Everything joined by metal. From + or − you would get to every part there is
    const place = [start]
    const names = new Set([key(start)])
    for (const at of place)
      for (const next of links.get(key(at)) ?? [])
        if (!names.has(key(next))) {
          names.add(key(next))
          place.push(next)
        }
    if (place.some(isPower)) return
    for (const at of place) {
      const part = others.find(({ id }) => id === at.partId)
      if (!part || seen.has(key(at))) continue
      seen.add(key(at))
      if (part.type !== 'resistor') {
        if (part.type !== 'breadboard') found.add(part.id)
        continue
      }
      const across = findPart(part.type)!.pins.find((other) => other !== at.pin)!
      if (seen.has(key({ partId: part.id, pin: across }))) continue
      seen.add(key({ partId: part.id, pin: across }))
      visit({ partId: part.id, pin: across })
    }
  }
  visit({ partId: board.id, pin })
  return [...found]
}

/** Compares the code of a board with the circuit around it. Worst first. Empty when all is well, or when the code can't run here. */
export function checkBeforeUpload(circuit: Circuit, boardId: string, code: string): Finding[] {
  const board = circuit.parts.find(({ id }) => id === boardId)
  const use = pinUse(code)
  if (!board || !use) return []
  const partOf = (id: string) => circuit.parts.find((part) => part.id === id)!
  const isLight = (id: string) => electricsOf(partOf(id)).some((element) => element.kind === 'led')

  // Every output on, off and alone, with the buttons up and down
  const states = (level: (pin: string) => number): PinStates =>
    Object.fromEntries(Object.entries(use.pins).map(([pin, state]): [string, PinState] => [pin, use.outputs.includes(pin) ? { mode: 'output', level: level(pin) } : state]))
  const moments = [
    states(() => 0),
    states(() => 1),
    ...(use.outputs.length > 1 ? use.outputs.flatMap((only) => [states((pin) => (pin === only ? 1 : 0)), states((pin) => (pin === only ? 0 : 1))]) : []),
  ]
  const touched: Circuit = {
    ...circuit,
    parts: circuit.parts.map((part) => ({ ...part, settings: { ...part.settings, ...findPart(part.type)?.hold } })),
  }
  const hasButtons = touched.parts.some((part) => findPart(part.type)?.hold)
  const most: Record<string, number> = {}
  for (const now of hasButtons ? [circuit, touched] : [circuit])
    for (const pins of moments)
      for (const [id, amps] of Object.entries(currentsOf(now, { [boardId]: pins }).parts)) most[id] = Math.max(most[id] ?? 0, Math.abs(amps))

  const tooMuch = circuit.parts.filter(({ id, type }) => (most[id] ?? 0) > (findPart(type)?.limit?.amps ?? Infinity))
  if (tooMuch.some(({ type }) => findPart(type)!.limit!.then === 'shorts')) return [{ kind: 'short' }]
  const findings: Finding[] = tooMuch.map(({ id }) => ({ kind: 'burns', partId: id }))

  const io = findPart(board.type)!.pins.filter(isIo)
  const on = Object.fromEntries(io.map((pin) => [pin, partsOn(circuit, board, pin)]))
  const used = [...use.outputs, ...use.notOutputs, ...use.inputs]
  // A pin that is written somewhere in the code may only be used later
  const mentioned = (pin: string) => new RegExp(`\\b${pin.replace('D', '')}\\b`).test(code.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''))
  const unused = io.flatMap((pin) => (used.includes(pin) || mentioned(pin) ? [] : on[pin].slice(0, 1).map((partId) => ({ pin, partId }))))
  const wired = (pin: string) => circuit.wires.some((wire) => [wire.from, wire.to].some((end) => isPlugged(end) && end.partId === boardId && end.pin === pin))
  const alone = used.filter((pin) => !on[pin].length && !(use.inputs.includes(pin) && wired(pin)) && !SERIAL_PINS.includes(pin))

  for (const pin of alone) {
    // An output wants a light, an input wants something to touch
    const match = unused.findIndex(({ partId }) => isLight(partId) !== use.inputs.includes(pin))
    if (match >= 0) findings.push({ kind: 'otherPin', ...unused.splice(match, 1)[0], used: pin })
    else if (pin !== LIGHT_PIN) findings.push({ kind: 'nothingThere', pin })
  }
  findings.push(...use.notOutputs.map((pin) => ({ kind: 'noPinMode' as const, pin })))
  findings.push(...unused.map((it) => ({ kind: 'unused' as const, ...it })))
  for (const pin of use.outputs)
    for (const partId of on[pin]) if (isLight(partId) && (most[partId] ?? 0) < DARK) findings.push({ kind: 'neverLights', partId, pin })

  const order: Finding['kind'][] = ['burns', 'otherPin', 'noPinMode', 'nothingThere', 'neverLights', 'unused']
  return findings.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
}
