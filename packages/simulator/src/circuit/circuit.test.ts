import { expect, test } from 'vitest'
import { addPart, emptyCircuit, record, redo, removePart, startHistory, undo, updatePart } from '..'

const led = { id: 'a', type: 'led', x: 0, y: 0, rotation: 0, settings: {} }

test('adds, changes and removes parts without touching the old circuit', () => {
  const added = addPart(emptyCircuit, led)
  const moved = updatePart(added, 'a', { x: 16 })
  expect(moved.parts[0].x).toBe(16)
  expect(added.parts[0].x).toBe(0)
  expect(removePart(moved, 'a')).toEqual(emptyCircuit)
})

test('undo and redo', () => {
  const history = record(record(startHistory(1), 2), 3)
  expect(undo(history).present).toBe(2)
  expect(redo(undo(history)).present).toBe(3)
  expect(redo(history)).toBe(history)
  expect(undo(startHistory(1)).present).toBe(1)
})

test('a new change after undo drops the redo steps', () => {
  const history = record(undo(record(startHistory(1), 2)), 5)
  expect(history.future).toEqual([])
  expect(undo(history).present).toBe(1)
})

test('an edit that changes nothing is not an undo step', () => {
  const history = startHistory(emptyCircuit)
  expect(record(history, emptyCircuit)).toBe(history)
})
