import type { PartDefinition } from '../types'
import svg from './push-button.svg?raw'
import { text } from './text'

export const pushButton: PartDefinition = {
  type: 'push-button',
  text,
  pins: ['A1', 'A2', 'B1', 'B2'],
  contact: 'male',
  // 2 holes wide and 3 high, so it fits over the gap of a breadboard
  scale: 32 / 48,
  electrics: ({ pressed }) => [
    { kind: 'join', pins: ['A1', 'A2'] },
    { kind: 'join', pins: ['B1', 'B2'] },
    ...(pressed ? [{ kind: 'join' as const, pins: ['A1', 'B1'] }] : []),
  ],
  hold: { pressed: 'yes' },
  svg: () => svg,
  attributes: ({ pressed }) => ({ 'data-pressed': String(!!pressed) }),
}
