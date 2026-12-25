import type { PartDefinition } from '../types'
import svg from './led.svg?raw'
import { text } from './text'

/** Amps at which it is fully bright. */
const FULL = 0.02

export const led: PartDefinition = {
  type: 'led',
  text,
  pins: ['anode', 'cathode'],
  contact: 'male',
  flips: true,
  scale: 16 / 29,
  // A typical red LED
  electrics: () => [{ kind: 'led', anode: 'anode', cathode: 'cathode', volts: 1.8, ohms: 20 }],
  limit: { amps: 0.04, then: 'burns' },
  // Eyes notice small changes in dim light, so the glow rises fast at first
  live: (current) => ({ '--glow': Math.sqrt(Math.min(1, Math.max(0, current) / FULL)).toFixed(2) }),
  svg: () => svg,
}
