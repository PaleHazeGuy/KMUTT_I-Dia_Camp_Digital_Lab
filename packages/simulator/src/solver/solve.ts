import { isPlugged, type Circuit, type CircuitPart, type PinRef } from '../circuit/circuit'

/** How a part behaves electrically. Pins are pin ids of that part. */
export type Element =
  /** Two pins joined by metal, like a closed switch. */
  | { kind: 'join'; a: string; b: string }
  /** `ohms` is the resistance inside the battery. */
  | { kind: 'battery'; plus: string; minus: string; volts: number; ohms: number }
  /** Blocks until it gets `volts`, then only `ohms` holds the current back. */
  | { kind: 'led'; anode: string; cathode: string; volts: number; ohms: number }

/** In amps, by id. */
export interface Currents {
  parts: Record<string, number>
  /** Positive when the current goes from the `from` end to the `to` end. */
  wires: Record<string, number>
}

interface Branch {
  partId: string
  kind: 'battery' | 'led'
  plusPin: string
  minusPin: string
  plus: number
  minus: number
  volts: number
  ohms: number
  on: boolean
}

/** A wire, or two pins joined inside a part. */
interface Metal {
  wireId?: string
  a: string
  b: string
}

/** Resistance of an LED that is off. Not infinite, so every point still has a voltage. */
const OFF_OHMS = 1e8
const MAX_ROUNDS = 200

export function solve(circuit: Circuit, elementsOf: (part: CircuitPart) => Element[]): Currents {
  const joined = new Groups()
  const key = ({ partId, pin }: PinRef) => `${partId} ${pin}`
  const elements = circuit.parts.flatMap((part) => elementsOf(part).map((element) => ({ partId: part.id, element })))

  const metal: Metal[] = []
  for (const { id, from, to } of circuit.wires)
    if (isPlugged(from) && isPlugged(to)) metal.push({ wireId: id, a: key(from), b: key(to) })
  for (const { partId, element } of elements)
    if (element.kind === 'join') metal.push({ a: key({ partId, pin: element.a }), b: key({ partId, pin: element.b }) })
  for (const { a, b } of metal) joined.merge(a, b)

  // Everything joined by metal is one node with one voltage
  const nodes = new Map<string, number>()
  const nodeOf = (partId: string, pin: string) => {
    const root = joined.find(key({ partId, pin }))
    if (!nodes.has(root)) nodes.set(root, nodes.size)
    return nodes.get(root)!
  }
  const branches: Branch[] = []
  for (const { partId, element } of elements) {
    if (element.kind === 'join') continue
    const [plus, minus] = element.kind === 'battery' ? [element.plus, element.minus] : [element.anode, element.cathode]
    branches.push({
      partId,
      kind: element.kind,
      plusPin: key({ partId, pin: plus }),
      minusPin: key({ partId, pin: minus }),
      plus: nodeOf(partId, plus),
      minus: nodeOf(partId, minus),
      volts: element.volts,
      ohms: element.ohms,
      on: element.kind === 'battery',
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

  const currents: Currents = { parts: {}, wires: {} }
  const entering = new Map<string, number>()
  for (const { partId, kind, plusPin, minusPin, plus, minus, volts, ohms, on } of branches) {
    const across = voltages[plus] - voltages[minus]
    const amps = !on ? 0 : (kind === 'battery' ? volts - across : across - volts) / ohms
    currents.parts[partId] = amps
    // A battery pushes current out of its plus pin, an LED takes it in there
    const out = kind === 'battery' ? amps : -amps
    entering.set(plusPin, (entering.get(plusPin) ?? 0) + out)
    entering.set(minusPin, (entering.get(minusPin) ?? 0) - out)
  }
  currents.wires = wireCurrents(metal, entering)
  return currents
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

/** Splits the current over the wires, as if they all had the same small resistance. */
function wireCurrents(metal: Metal[], entering: Map<string, number>): Record<string, number> {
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
  return Object.fromEntries(
    metal.flatMap(({ wireId, a, b }) => (wireId ? [[wireId, voltages[pins.get(a)!] - voltages[pins.get(b)!]]] : [])),
  )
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
