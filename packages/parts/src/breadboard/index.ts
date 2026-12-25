import type { PartDefinition } from '../types'
import { drawing } from './drawing'
import { HOLES, STRIPS } from './holes'
import { text } from './text'

export const breadboard: PartDefinition = {
  type: 'breadboard',
  text,
  pins: HOLES.map(({ id }) => id),
  contact: 'female',
  scale: 1,
  electrics: () => STRIPS.map((pins) => ({ kind: 'join', pins })),
  svg: () => drawing,
}
