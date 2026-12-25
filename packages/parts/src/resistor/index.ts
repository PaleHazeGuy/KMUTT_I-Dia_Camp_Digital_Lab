import type { PartDefinition } from '../types'
import svg from './resistor.svg?raw'
import { text } from './text'

/** The first two bands are digits, the third says how many zeros follow. */
const BAND_COLORS = ['#2b2628', '#835331', '#c84944', '#e2792f']
const BANDS: Record<string, number[]> = {
  '220': [2, 2, 1],
  '330': [3, 3, 1],
  '1000': [1, 0, 2],
  '10000': [1, 0, 3],
}

export const resistor: PartDefinition = {
  type: 'resistor',
  text,
  pins: ['1', '2'],
  contact: 'male',
  scale: 80 / 148,
  settings: [{ key: 'ohms', options: Object.keys(BANDS), default: '220' }],
  electrics: ({ ohms }) => [{ kind: 'resistor', a: '1', b: '2', ohms: Number(ohms) }],
  svg: ({ ohms }) =>
    BANDS[ohms].reduce((drawing, digit, index) => drawing.replace(`fill="band-${index + 1}"`, `fill="${BAND_COLORS[digit]}"`), svg),
}
