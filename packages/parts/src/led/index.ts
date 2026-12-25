import type { PartDefinition } from '../types'
import svg from './led.svg?raw'
import { text } from './text'

export const led: PartDefinition = {
  type: 'led',
  text,
  pins: ['anode', 'cathode'],
  contact: 'male',
  scale: 16 / 29,
  svg: () => svg,
}
