import { expect, test } from 'vitest'
import { fileLoader, lessonFile, readLesson, uploadName } from '.'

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

test('has no slides when nothing is saved', () => {
  for (const rows of [null, undefined, []]) expect(readLesson(rows)).toEqual([])
})

test('fetches an uploaded picture once, and again after it failed', async () => {
  let tries = 0
  const load = fileLoader('./lesson/', async (id) => {
    if (++tries === 1) throw new Error('offline')
    return `picture ${id}`
  })
  await expect(load(uploadName('a'))).rejects.toThrow('offline')
  expect(await load(uploadName('a'))).toBe('picture a')
  expect(await load(uploadName('a'))).toBe('picture a')
  expect(tries).toBe(2)
  expect(await load('led.png')).toBe('./lesson/led.png')
})

test('a step of a Canva design has nothing else', () => {
  expect(readLesson(['{"design":"upload:a","step":2,"title":"x"}', '{"design":"upload:a","step":-1}'])).toEqual([
    { design: 'upload:a', step: 2 },
    { design: 'upload:a', step: 0 },
  ])
})
