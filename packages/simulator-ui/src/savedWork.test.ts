import type { Circuit } from '@digital-lab/simulator'
import { expect, test } from 'vitest'
import { packWork, parseWork, readWork } from './savedWork'

const part = (id: string, type: string, settings = {}) => ({ id, type, x: 16, y: 32, rotation: 1, settings })
const wire = (id: string, from: [string, string], to: [string, string]) => ({
  id,
  from: { partId: from[0], pin: from[1] },
  to: { partId: to[0], pin: to[1] },
  corners: [{ x: 1, y: 2 }],
  color: 'red' as const,
})
const read = (circuit: Circuit, codes = {}) => readWork(JSON.stringify({ circuit, codes }))

test('work comes back the way it was', () => {
  const circuit = {
    parts: [part('uno', 'arduino-uno'), part('led', 'led', { flipped: 'yes' }), part('r', 'resistor', { ohms: '1000' })],
    wires: [wire('a', ['uno', 'D13'], ['led', 'anode'])],
  }
  const codes = { uno: 'void setup() {}\nvoid loop() {}' }
  expect(read(circuit, codes)).toEqual({ circuit, codes })
})

test('leaves out what does not exist any more', () => {
  const { circuit } = read({
    parts: [part('led', 'led'), part('old', 'teapot'), part('r', 'resistor', { ohms: 'lots' })],
    wires: [wire('a', ['old', 'lid'], ['led', 'anode']), wire('b', ['r', '1'], ['led', 'tail']), wire('c', ['r', '1'], ['led', 'anode'])],
  })
  expect(circuit.parts.map(({ id }) => id)).toEqual(['led', 'r'])
  expect(circuit.parts[1].settings.ohms).toBe('220')
  expect(circuit.wires.map(({ id }) => id)).toEqual(['c'])
})

test('starts empty when nothing useful is saved', () => {
  for (const saved of [null, '', 'oops', 'null', '{}', '{"circuit":{"parts":5}}'])
    expect(readWork(saved)).toEqual({ circuit: { parts: [], wires: [] }, codes: {} })
})

test('a file only keeps code of boards that are there', () => {
  const circuit = { parts: [part('uno', 'arduino-uno')], wires: [] }
  expect(parseWork(packWork({ circuit, codes: { uno: 'a', deleted: 'b' } }))).toEqual({ circuit, codes: { uno: 'a' } })
})

test('says no to files that are something else', () => {
  for (const file of ['', 'hello', '[]', '{"name":"package"}', '{"circuit":{"parts":[null],"wires":[]}}']) expect(parseWork(file)).toBeNull()
})
