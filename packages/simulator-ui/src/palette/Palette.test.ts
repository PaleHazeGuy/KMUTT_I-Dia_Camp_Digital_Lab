import { PARTS } from '@digital-lab/parts'
import { expect, test } from 'vitest'
import { findParts } from './Palette'

const types = (search: string) => findParts(search).map(({ type }) => type)

test('finds parts by name, by other words and in both languages', () => {
  expect(findParts('  ')).toEqual(PARTS)
  expect(types('BREAD')).toEqual(['breadboard'])
  expect(types('knob')).toEqual(['potentiometer'])
  expect(types('ปุ่มกด')).toEqual(['push-button'])
  expect(types('light')).toEqual(['led', 'rgb-led'])
  expect(types('led rgb')).toEqual(['rgb-led'])
  expect(types('res')[0]).toBe('resistor')
  expect(types('banana')).toEqual([])
})
