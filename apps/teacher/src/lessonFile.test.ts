import { expect, test } from 'vitest'
import { newDesign } from './designs'
import { readLessonFile, writeLessonFile } from './lessonFile'

const PICTURE = 'data:image/webp;base64,AAAA'
const noDesign = () => Promise.reject(new Error('should not ask'))
const noShrink = () => Promise.reject(new Error('should not shrink'))

test('a lesson comes back the same, with its pictures in the file', async () => {
  const file = await writeLessonFile('วันแรก', [{ title: 'ไฟ', points: ['a'] }, { picture: 'upload:x' }, {}], async () => PICTURE, noDesign)
  expect(await readLessonFile(file, noShrink)).toEqual({ name: 'วันแรก', slides: [{ title: 'ไฟ', points: ['a'] }, { picture: PICTURE }, {}] })
})

test('takes a plain list of slides, and shrinks pictures the database would refuse', async () => {
  const file = JSON.stringify([{ title: 'One' }, { picture: 'data:image/png;base64,AAAA' }])
  expect(await readLessonFile(file, async () => PICTURE)).toEqual({ name: '', slides: [{ title: 'One' }, { picture: PICTURE }] })
})

test('refuses files that are not a lesson', async () => {
  for (const file of ['', 'hi', 'null', '{}', '{"parts":[]}', JSON.stringify([{ text: 'x'.repeat(5000) }])]) await expect(readLessonFile(file, noShrink)).rejects.toThrow()
})

test('takes Canva designs along, one time each', async () => {
  let asked = 0
  const file = await writeLessonFile('', [{ design: 'upload:d', step: 0 }, { design: 'upload:d', step: 1 }], async () => PICTURE, async () => (asked++, 'AAEC'))
  const { slides } = await readLessonFile(file, noShrink)
  expect(asked).toBe(1)
  expect(slides.map(({ step }) => step)).toEqual([0, 1])
  expect(slides[0]!.design).toBe(slides[1]!.design)
  expect([...newDesign(slides[0]!.design!)!]).toEqual([0, 1, 2])
  await expect(readLessonFile('{"slides":[{"design":"upload:d"}]}', noShrink)).rejects.toThrow()
})
