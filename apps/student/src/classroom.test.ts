import { expect, test } from 'vitest'
import { readClassroom } from './classroom'

const outside = { name: null, screen: 'waiting', slide: 0, lessonId: null, lesson: [], call: null, online: true }

test('comes back to the class after a refresh', () => {
  const classroom = { name: 'Mint', screen: 'slides', slide: 3, lessonId: 'a', lesson: [{ title: 'One' }, {}], call: { reason: 'circuit', coming: true }, online: true }
  expect(readClassroom(JSON.stringify(classroom))).toEqual(classroom)
})

test('starts outside when nothing useful is saved', () => {
  for (const saved of [null, '', 'null', '{}', '{"name":"  "}', '{"name":5}']) expect(readClassroom(saved)).toEqual(outside)
})

test('leaves out what it does not know', () => {
  expect(readClassroom('{"name":" Mint   M ","screen":"party","slide":-2,"call":{"reason":"pizza"}}')).toEqual({ ...outside, name: 'Mint M' })
})
