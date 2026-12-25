import { expect, test } from 'vitest'
import { closestSegment, wirePath } from './wirePath'

const corner = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
]

test('straight wire', () => {
  expect(wirePath([corner[0], corner[1]])).toBe('M0 0L100 0')
})

test('corners are rounded', () => {
  expect(wirePath(corner)).toBe('M0 0L88 0Q100 0 100 12L100 100')
})

test('points on top of each other do not break the path', () => {
  expect(wirePath([corner[0], corner[0], corner[0]])).not.toContain('NaN')
})

test('finds the closest stretch of wire', () => {
  expect(closestSegment(corner, { x: 40, y: 5 })).toBe(0)
  expect(closestSegment(corner, { x: 95, y: 70 })).toBe(1)
})
