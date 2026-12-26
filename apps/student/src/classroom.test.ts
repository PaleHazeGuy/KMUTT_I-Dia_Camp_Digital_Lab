import { expect, test } from 'vitest'
import { readCall, readClass, readClassroom } from './classroom'

const outside = { name: null, screen: 'waiting', slide: 0, call: null, online: true }

test('comes back to the class after a refresh', () => {
  const classroom = { name: 'Mint', screen: 'slides', slide: 3, call: { reason: 'circuit', coming: true }, online: true }
  expect(readClassroom(JSON.stringify(classroom))).toEqual(classroom)
})

test('starts outside when nothing useful is saved', () => {
  for (const saved of [null, '', 'null', '{}', '{"name":"  "}', '{"name":5}']) expect(readClassroom(saved)).toEqual(outside)
})

test('leaves out what it does not know', () => {
  expect(readClassroom('{"name":" Mint   M ","screen":"party","slide":-2,"call":{"reason":"pizza"}}')).toEqual({ ...outside, name: 'Mint M' })
})

test('takes only a real screen, slide and call from the staff', () => {
  expect(readClass({ screen: 'slides', slide: 4 })).toEqual({ screen: 'slides', slide: 4 })
  for (const value of [null, 'slides', { screen: 'party', slide: 1.5 }]) expect(readClass(value)).toEqual({ screen: 'waiting', slide: 0 })
  expect(readCall({ reason: 'code', coming: true, at: 5 })).toEqual({ reason: 'code', coming: true })
  for (const value of [null, {}, { reason: 'pizza' }]) expect(readCall(value)).toBeNull()
})
