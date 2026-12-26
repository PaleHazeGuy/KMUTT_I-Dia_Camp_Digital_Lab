import { expect, test } from 'vitest'
import { readCall, readClass } from '.'

test('takes only a real screen, slide and call from the staff', () => {
  expect(readClass({ screen: 'slides', slide: 4, lessonId: '-Oa_1' })).toEqual({ screen: 'slides', slide: 4, lessonId: '-Oa_1' })
  for (const value of [null, 'slides', { screen: 'party', slide: 1.5, lessonId: '../staff' }]) expect(readClass(value)).toEqual({ screen: 'waiting', slide: 0, lessonId: null })
  expect(readCall({ reason: 'code', coming: true, at: 5 })).toEqual({ reason: 'code', coming: true })
  for (const value of [null, {}, { reason: 'pizza' }]) expect(readCall(value)).toBeNull()
})
