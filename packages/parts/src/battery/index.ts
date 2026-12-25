import type { PartDefinition } from '../types'
import oneCell from './battery-1.svg?raw'
import twoCells from './battery-2.svg?raw'
import { text } from './text'

export const battery: PartDefinition = {
  type: 'battery',
  text,
  pins: ['positive', 'negative'],
  contact: 'male',
  wireColors: { positive: 'red', negative: 'black' },
  scale: 416 / 222,
  settings: [{ key: 'cells', options: ['1', '2'], default: '2' }],
  svg: ({ cells }) => (cells === '1' ? oneCell : twoCells),
}
