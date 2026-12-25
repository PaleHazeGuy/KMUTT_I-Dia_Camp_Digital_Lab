import { expect, test } from 'vitest'
import { addPart, addWire, emptyCircuit, removePart, removeWire, updateWire, withoutSegment, type Wire } from '..'

const part = (id: string) => ({ id, type: 'led', x: 0, y: 0, rotation: 0, settings: {} })
const parts = ['a', 'b', 'c'].reduce((circuit, id) => addPart(circuit, part(id)), emptyCircuit)
const wire = (id: string, from: string, to: string): Wire => ({
  id,
  from: { partId: from, pin: 'anode' },
  to: { partId: to, pin: 'cathode' },
  corners: [],
  color: 'red',
})

test('adds, changes and removes wires', () => {
  const wired = addWire(parts, wire('1', 'a', 'b'))
  expect(updateWire(wired, '1', { color: 'black' }).wires[0].color).toBe('black')
  expect(removeWire(wired, '1').wires).toEqual([])
})

test('a pin only takes one wire', () => {
  const wired = addWire(parts, wire('1', 'a', 'b'))
  const sameLeg = wire('2', 'a', 'c')
  expect(addWire(wired, sameLeg)).toBe(wired)
  expect(addWire(wired, wire('2', 'c', 'b'))).toBe(wired)
  expect(addWire(wired, { ...sameLeg, from: sameLeg.to })).toBe(wired)
  expect(addWire(wired, wire('2', 'b', 'a')).wires).toHaveLength(2)
})

test('deleting a segment joins its neighbors', () => {
  const corners = [1, 2, 3].map((n) => ({ x: n, y: 0 }))
  expect(withoutSegment(corners, 0).map(({ x }) => x)).toEqual([2, 3])
  expect(withoutSegment(corners, 1).map(({ x }) => x)).toEqual([3])
  expect(withoutSegment(corners, 3).map(({ x }) => x)).toEqual([1, 2])
})

test('removing a part removes only the wires attached to it', () => {
  const wired = [wire('1', 'a', 'b'), wire('2', 'b', 'c'), wire('3', 'c', 'a')].reduce(addWire, parts)
  expect(removePart(wired, 'b').wires.map(({ id }) => id)).toEqual(['3'])
})
