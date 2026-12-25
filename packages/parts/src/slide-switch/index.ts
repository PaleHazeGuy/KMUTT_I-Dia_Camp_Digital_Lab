import type { PartDefinition } from '../types'
import svg from './slide-switch.svg?raw'
import { text } from './text'

export const slideSwitch: PartDefinition = {
  type: 'slide-switch',
  text,
  pins: ['L', 'COM', 'R'],
  contact: 'male',
  scale: 32 / 24,
  settings: [{ key: 'position', options: ['left', 'right'], default: 'left' }],
  electrics: ({ position }) => [{ kind: 'join', a: 'COM', b: position === 'left' ? 'L' : 'R' }],
  svg: () => svg,
  attributes: ({ position }) => ({ 'data-switch-position': position }),
}
