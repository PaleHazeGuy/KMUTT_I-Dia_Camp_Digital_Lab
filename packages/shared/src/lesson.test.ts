import { expect, test } from 'vitest'
import { lessonFile, readLesson } from '.'

test('reads one slide per row and keeps the numbers right when a row is broken', () => {
  expect(readLesson(['{"title":"One","points":["a","",5,"b"]}', '{"title":', 'null', '{"picture":" led.png ","video":7,"extra":true}'])).toEqual([
    { title: 'One', points: ['a', 'b'] },
    {},
    {},
    { picture: 'led.png' },
  ])
})

test('finds files in the folder of the lesson or online', () => {
  expect(lessonFile('./lesson/', 'day 1/what?.png')).toBe('./lesson/day%201/what%3F.png')
  expect(lessonFile('./lesson/', 'https://example.com/a.png')).toBe('https://example.com/a.png')
})
