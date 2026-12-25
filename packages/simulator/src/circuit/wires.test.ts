import { expect, test } from 'vitest'
import { addPart, addWire, emptyCircuit, movePlug, removePart, removeWire, updateWire, wireAt, withoutSegment, type Wire } from '..'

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

test('a plug can be pulled out and put in another free pin', () => {
  const wired = [wire('1', 'a', 'b'), wire('2', 'b', 'c')].reduce(addWire, parts)
  const { to } = wired.wires[0]
  const loose = movePlug(wired, '1', 'to', { x: 5, y: 5, out: { x: 0, y: 1 }, contact: 'male' })
  expect(wireAt(loose, to)).toBeUndefined()
  expect(removePart(loose, 'b').wires.map(({ id }) => id)).toEqual(['1'])
  expect(removePart(loose, 'a').wires.map(({ id }) => id)).toEqual(['2'])

  const free = { partId: 'c', pin: 'anode' }
  expect(wireAt(movePlug(loose, '1', 'to', free), free)?.id).toBe('1')
  expect(movePlug(loose, '1', 'to', wired.wires[1].to)).toBe(loose)
})
