import { expect, test } from 'vitest'
import { moveTogether, removeTogether, rotateTogether, type Circuit, type Wire } from '..'

const part = (id: string, x: number) => ({ id, type: 'led', x, y: 0, rotation: 0, settings: {} })
const wire = (id: string, from: Wire['from'], to: Wire['to']): Wire => ({ id, from, to, corners: [{ x: 8, y: 8 }], color: 'red' })
const leg = (partId: string) => ({ partId, pin: 'anode' })
const loose = { x: 40, y: 0, out: { x: 0, y: 1 }, contact: 'male' as const }

const circuit: Circuit = {
  parts: [part('a', 0), part('b', 16), part('c', 32)],
  wires: [wire('ab', leg('a'), leg('b')), wire('bc', leg('b'), leg('c')), wire('hanging', leg('a'), loose)],
}
const cornersOf = ({ wires }: Circuit) => wires.map(({ corners }) => corners[0])

test('moves the bends of wires between moved parts', () => {
  const moved = moveTogether(circuit, ['a', 'b'], { x: 16, y: 32 })
  expect(moved.parts.map(({ x, y }) => [x, y])).toEqual([[16, 32], [32, 32], [32, 0]])
  expect(cornersOf(moved)).toEqual([{ x: 24, y: 40 }, { x: 8, y: 8 }, { x: 8, y: 8 }])
})

test('a loose end only moves when its wire is selected', () => {
  expect(moveTogether(circuit, ['a'], { x: 16, y: 0 }).wires[2].to).toEqual(loose)
  expect(moveTogether(circuit, ['a', 'hanging'], { x: 16, y: 0 }).wires[2].to).toEqual({ ...loose, x: 56 })
})

test('the bends of a selected wire move, even when one end stays plugged in', () => {
  const moved = moveTogether(circuit, ['c', 'bc'], { x: 16, y: 32 })
  expect(moved.wires[1]).toEqual({ ...circuit.wires[1], corners: [{ x: 24, y: 40 }] })
})

test('moving nothing changes nothing', () => {
  expect(moveTogether(circuit, ['a'], { x: 0, y: 0 })).toBe(circuit)
  expect(moveTogether(circuit, ['ab'], { x: 16, y: 0 })).toBe(circuit)
})

test('four rotations return to the start', () => {
  const ids = ['a', 'b', 'c', 'hanging']
  const once = rotateTogether(circuit, ids, { x: 16, y: 0 })
  expect(once.parts.map(({ x, y, rotation }) => [x, y, rotation])).toEqual([[16, -16, 1], [16, 0, 1], [16, 16, 1]])
  const full = [1, 2, 3].reduce((old) => rotateTogether(old, ids, { x: 16, y: 0 }), once)
  expect(JSON.stringify(full).replaceAll('-0', '0')).toBe(JSON.stringify(circuit))
})

test('removes parts and wires together', () => {
  const left = removeTogether(circuit, ['c', 'ab'])
  expect(left.parts.map(({ id }) => id)).toEqual(['a', 'b'])
  expect(left.wires.map(({ id }) => id)).toEqual(['hanging'])
})
