import { solve, type Circuit } from '@digital-lab/simulator'
import { expect, test } from 'vitest'
import { electricsOf } from '.'

/** Parts as `id: [type, settings]`, wires as `'battery.positive led.anode'`. */
function run(parts: Record<string, [string, Record<string, string>?]>, wires: string[]) {
  const pinRef = (text: string) => {
    const [partId, pin] = text.split('.')
    return { partId, pin }
  }
  const circuit: Circuit = {
    parts: Object.entries(parts).map(([id, [type, settings = {}]]) => ({ id, type, settings, x: 0, y: 0, rotation: 0 })),
    wires: wires.map((wire, index) => {
      const [from, to] = wire.split(' ').map(pinRef)
      return { id: String(index), from, to, corners: [], color: 'red' }
    }),
  }
  return solve(circuit, electricsOf)
}

const currents = (...circuit: Parameters<typeof run>) => run(...circuit).parts

const twoCells: [string, Record<string, string>] = ['battery', { cells: '2' }]

test('two cells light an LED', () => {
  const { led, battery } = currents({ battery: twoCells, led: ['led'] }, ['battery.positive led.anode', 'led.cathode battery.negative'])
  expect(led).toBeGreaterThan(0.02)
  expect(battery).toBeCloseTo(led)
})

test('one cell is too weak for an LED', () => {
  const { led } = currents({ battery: ['battery', { cells: '1' }], led: ['led'] }, ['battery.positive led.anode', 'led.cathode battery.negative'])
  expect(led).toBe(0)
})

test('an LED does not light backwards or with a loose leg', () => {
  const parts = { battery: twoCells, led: ['led'] as [string] }
  expect(currents(parts, ['battery.positive led.cathode', 'led.anode battery.negative']).led).toBe(0)
  expect(currents(parts, ['battery.positive led.anode']).led).toBe(0)
  expect(currents(parts, []).led).toBe(0)
})

test('the switch joins the middle pin to one side', () => {
  const lit = (position: string) =>
    currents({ battery: twoCells, switch: ['slide-switch', { position }], led: ['led'] }, [
      'battery.positive switch.COM',
      'switch.L led.anode',
      'led.cathode battery.negative',
    ]).led > 0
  expect(lit('left')).toBe(true)
  expect(lit('right')).toBe(false)
})

test('two LEDs in a row need more than two cells', () => {
  const wires = ['battery.positive a.anode', 'a.cathode b.anode', 'b.cathode battery.negative']
  const weak = currents({ battery: twoCells, a: ['led'], b: ['led'] }, wires)
  expect([weak.a, weak.b]).toEqual([0, 0])

  const strong = currents({ battery: twoCells, more: twoCells, a: ['led'], b: ['led'] }, [
    'battery.positive a.anode',
    'a.cathode b.anode',
    'b.cathode more.negative',
    'more.positive battery.negative',
  ])
  expect(strong.a).toBeGreaterThan(0)
  expect(strong.a).toBeCloseTo(strong.b)
})

test('separate circuits do not affect each other', () => {
  const { a, b } = currents({ one: twoCells, a: ['led'], two: twoCells, b: ['led'] }, [
    'one.positive a.anode',
    'a.cathode one.negative',
    'two.positive b.cathode',
    'b.anode two.negative',
  ])
  expect(a).toBeGreaterThan(0)
  expect(b).toBe(0)
})

test('the same current goes through every wire in a loop, from + to −', () => {
  const { parts, wires } = run({ battery: twoCells, switch: ['slide-switch', { position: 'left' }], led: ['led'] }, [
    'battery.positive switch.COM',
    'led.anode switch.L',
    'led.cathode battery.negative',
  ])
  expect(wires[0]).toBeCloseTo(parts.led)
  expect(wires[1]).toBeCloseTo(-parts.led)
  expect(wires[2]).toBeCloseTo(parts.led)
})

test('no current in wires that lead nowhere', () => {
  const { wires } = run({ battery: twoCells, led: ['led'] }, ['battery.positive led.anode'])
  expect(wires[0]).toBeCloseTo(0)
})

test('a wire from + to − carries a huge current', () => {
  expect(run({ battery: twoCells }, ['battery.positive battery.negative']).wires[0]).toBeCloseTo(10)
})
