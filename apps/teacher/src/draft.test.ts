import { expect, test } from 'vitest'
import { move, newSlide, toSlide } from './draft'

test('a slide stays the same when it is opened and saved again', () => {
  const slide = { title: 'LED', text: 'Two legs.\nOne is longer.', points: ['a', 'b'], picture: 'upload:x', video: 'https://example.com/a.mp4' }
  expect(toSlide(newSlide(slide))).toEqual(slide)
})

test('leaves out empty fields and lines', () => {
  expect(toSlide({ ...newSlide(), title: '  ', points: '\n a \n\nb\n' })).toEqual({ points: ['a', 'b'] })
})

test('moves a slide up and down', () => {
  expect(move(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
  expect(move(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b'])
})
