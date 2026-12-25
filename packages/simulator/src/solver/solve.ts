import { isPlugged, type Circuit, type CircuitPart, type PinRef } from '../circuit/circuit'

/** How a part behaves electrically. Pins are pin ids of that part. */
export type Element =
  /** Pins joined by metal, like a closed switch or a row of a breadboard. `hidden` metal is not shown on the canvas. */
  | { kind: 'join'; pins: string[]; hidden?: boolean }
  /** `ohms` is the resistance inside the battery. */
  | { kind: 'battery'; plus: string; minus: string; volts: number; ohms: number }
  | { kind: 'resistor'; a: string; b: string; ohms: number }
  /** Blocks until it gets `volts`, then only `ohms` holds the current back. */
  | { kind: 'led'; anode: string; cathode: string; volts: number; ohms: number }

/** Joined metal between two pins of a part. */
interface Strip {
  partId: string
  from: string
  to: string
  hidden?: boolean
}

/** In amps, by id. */
export interface Currents {
  /** For a part with several currents, the biggest one. */
  parts: Record<string, number>
  /** By part id and pin: what goes into the part there. Negative when it comes out. */
  into: Record<string, Record<string, number>>
  /** Positive when the current goes from the `from` end to the `to` end. */
  wires: Record<string, number>
  /** Inside joined pins: from one pin that is in use to the next. */
  strips: (Strip & { amps: number })[]
  /** By part id and pin. Only the difference between two pins of the same circuit means something. */
  volts: Record<string, Record<string, number>>
  /** By part id and pin. Pins with the same value are connected through something that conducts. */
  groups: Record<string, Record<string, string>>
}

interface Branch {
  partId: string
  kind: 'battery' | 'led' | 'resistor'
  plusPin: string
  minusPin: string
  plus: number
  minus: number
  volts: number
  ohms: number
  on: boolean
}

/** A wire, or two other things that touch. */
interface Metal {
  wireId?: string
  strip?: Strip
  a: string
  b: string
}

/** Resistance of an LED that is off. Not infinite, so every point still has a voltage. */
const OFF_OHMS = 1e8
/** Anything above this is as good as not connected. */
const CONDUCTS = 1e7
const MAX_ROUNDS = 200

/** `contacts` are legs that sit in the hole of another part. */
export function solve(
  circuit: Circuit,
  elementsOf: (part: CircuitPart) => Element[],
  contacts: [PinRef, PinRef][] = [],
): Currents {
  const key = ({ partId, pin }: PinRef) => `${partId} ${pin}`
  const elements = circuit.parts.flatMap((part) => elementsOf(part).map((element) => ({ partId: part.id, element })))

  const metal: Metal[] = contacts.map(([leg, hole]) => ({ a: key(leg), b: key(hole) }))
  for (const { id, from, to } of circuit.wires)
    if (isPlugged(from) && isPlugged(to)) metal.push({ wireId: id, a: key(from), b: key(to) })

  const uses = new Map<string, number>()
  const use = (pin: string) => uses.set(pin, (uses.get(pin) ?? 0) + 1)
  for (const { a, b } of metal) [a, b].forEach(use)
  for (const { partId, element } of elements)
    pinsOf(element).forEach((pin) => use(key({ partId, pin })))

  for (const { partId, element } of elements) {
    if (element.kind !== 'join') continue
    // Most holes of a breadboard are empty, and those do not matter
    const used = element.pins.filter((pin) => uses.get(key({ partId, pin }))! > 1)
    used.slice(1).forEach((to, index) => {
      const from = used[index]
      metal.push({ strip: { partId, from, to, hidden: element.hidden }, a: key({ partId, pin: from }), b: key({ partId, pin: to }) })
    })
  }

  const joined = new Groups()
  for (const { a, b } of metal) joined.merge(a, b)

  // Everything joined by metal is one node with one voltage
  const nodes = new Map<string, number>()
  const nodeOf = (pin: string) => {
    const root = joined.find(pin)
    if (!nodes.has(root)) nodes.set(root, nodes.size)
    return nodes.get(root)!
  }
  const branches: Branch[] = []
  for (const { partId, element } of elements) {
    if (element.kind === 'join') continue
    const [plusPin, minusPin] = pinsOf(element).map((pin) => key({ partId, pin }))
    branches.push({
      partId,
      kind: element.kind,
      plusPin,
      minusPin,
      plus: nodeOf(plusPin),
      minus: nodeOf(minusPin),
      volts: element.kind === 'resistor' ? 0 : element.volts,
      ohms: element.ohms,
      on: element.kind !== 'led',
    })
  }

  // An LED is on or off depending on its voltage, which depends on the other LEDs.
  // Correct one wrong guess at a time until they all agree.
  let voltages = nodeVoltages(branches, nodes.size)
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const wrong = branches.find(
      (branch) => branch.kind === 'led' && branch.on !== voltages[branch.plus] - voltages[branch.minus] > branch.volts,
    )
    if (!wrong) break
    wrong.on = !wrong.on
    voltages = nodeVoltages(branches, nodes.size)
  }

  const connected = new Groups()
  for (const { plus, minus, ohms, on } of branches) if (on && ohms < CONDUCTS) connected.merge(String(plus), String(minus))

  const currents: Currents = { parts: {}, into: {}, wires: {}, strips: [], volts: {}, groups: {} }
  const entering = new Map<string, number>()
  for (const { partId, kind, plusPin, minusPin, plus, minus, volts, ohms, on } of branches) {
    const across = voltages[plus] - voltages[minus]
    const amps = !on ? 0 : (kind === 'battery' ? volts - across : across - volts) / ohms
    if (Math.abs(amps) >= Math.abs(currents.parts[partId] ?? 0)) currents.parts[partId] = amps
    // A battery pushes current out of its plus pin, other parts take it in there
    const out = kind === 'battery' ? amps : -amps
    entering.set(plusPin, (entering.get(plusPin) ?? 0) + out)
    entering.set(minusPin, (entering.get(minusPin) ?? 0) - out)
  }
  for (const { partId, element } of elements) {
    if (element.kind === 'join') continue
    const volts = (currents.volts[partId] ??= {})
    const groups = (currents.groups[partId] ??= {})
    const into = (currents.into[partId] ??= {})
    for (const pin of pinsOf(element)) {
      into[pin] = -(entering.get(key({ partId, pin })) ?? 0)
      const node = nodeOf(key({ partId, pin }))
      volts[pin] = voltages[node]
      groups[pin] = connected.find(String(node))
    }
  }
  metalCurrents(metal, entering).forEach((amps, index) => {
    const { wireId, strip } = metal[index]
    if (wireId) currents.wires[wireId] = amps
    if (strip) currents.strips.push({ ...strip, amps })
  })
  return currents
}

/** For parts with a plus and a minus, plus comes first. */
function pinsOf(element: Element): string[] {
  switch (element.kind) {
    case 'join':
      return element.pins
    case 'battery':
      return [element.plus, element.minus]
    case 'led':
      return [element.anode, element.cathode]
    case 'resistor':
      return [element.a, element.b]
  }
}

/** Nodal analysis: at every node, the current going in equals the current going out. */
function nodeVoltages(branches: Branch[], count: number): number[] {
  const rows = Array.from({ length: count }, () => new Array<number>(count + 1).fill(0))
  const islands = new Groups()
  for (const { plus, minus, volts, ohms, on } of branches) {
    islands.merge(String(plus), String(minus))
    const conductance = 1 / (on ? ohms : OFF_OHMS)
    const source = on ? volts * conductance : 0
    rows[plus][plus] += conductance
    rows[minus][minus] += conductance
    rows[plus][minus] -= conductance
    rows[minus][plus] -= conductance
    rows[plus][count] += source
    rows[minus][count] -= source
  }
  return eliminate(grounded(rows, islands))
}

/** Splits the current over wires and strips, as if they all had the same small resistance. From a to b. */
function metalCurrents(metal: Metal[], entering: Map<string, number>): number[] {
  const pins = new Map<string, number>()
  for (const pin of metal.flatMap(({ a, b }) => [a, b])) if (!pins.has(pin)) pins.set(pin, pins.size)
  const rows = Array.from({ length: pins.size }, () => new Array<number>(pins.size + 1).fill(0))
  for (const [pin, index] of pins) rows[index][pins.size] = entering.get(pin) ?? 0
  const islands = new Groups()
  for (const { a, b } of metal) {
    const [from, to] = [pins.get(a)!, pins.get(b)!]
    islands.merge(String(from), String(to))
    rows[from][from] += 1
    rows[to][to] += 1
    rows[from][to] -= 1
    rows[to][from] -= 1
  }
  const voltages = eliminate(grounded(rows, islands))
  return metal.map(({ a, b }) => voltages[pins.get(a)!] - voltages[pins.get(b)!])
}

/** Voltage is relative, so one node of each separate circuit counts as 0 V. */
function grounded(rows: number[][], islands: Groups) {
  return rows.map((row, node) =>
    islands.find(String(node)) === String(node) ? row.map((_, column) => (column === node ? 1 : 0)) : row,
  )
}

/** Gaussian elimination. Each row ends with its right-hand side. */
function eliminate(rows: number[][]): number[] {
  const size = rows.length
  for (let column = 0; column < size; column++) {
    let pivot = column
    for (let row = column + 1; row < size; row++)
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row
    ;[rows[column], rows[pivot]] = [rows[pivot], rows[column]]
    for (let row = column + 1; row < size; row++) {
      const factor = rows[row][column] / rows[column][column]
      if (!factor) continue
      for (let i = column; i <= size; i++) rows[row][i] -= factor * rows[column][i]
    }
  }
  const answer = new Array<number>(size).fill(0)
  for (let row = size - 1; row >= 0; row--) {
    let rest = rows[row][size]
    for (let i = row + 1; i < size; i++) rest -= rows[row][i] * answer[i]
    answer[row] = rest / rows[row][row]
  }
  return answer
}

/** Keeps track of which things are connected to each other. */
class Groups {
  private parents = new Map<string, string>()

  find(item: string): string {
    const parent = this.parents.get(item)
    return parent === undefined ? item : this.find(parent)
  }

  merge(a: string, b: string) {
    const [rootA, rootB] = [this.find(a), this.find(b)]
    if (rootA !== rootB) this.parents.set(rootA, rootB)
  }
}
