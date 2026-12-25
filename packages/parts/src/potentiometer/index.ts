import type { PartDefinition } from '../types'
import svg from './potentiometer.svg?raw'
import { text } from './text'

const OHMS = 10_000
/** What is left at the very end. Low enough for analogRead to give 0, and just too high to count as a short circuit. */
const END = 9.7
/** How far the knob goes around, in degrees. */
const SWEEP = 270

export const potentiometer: PartDefinition = {
  type: 'potentiometer',
  text,
  pins: ['1', '2', '3'],
  contact: 'male',
  scale: 1,
  settings: [{ key: 'turned', options: Array.from({ length: 101 }, (_, percent) => String(percent)), default: '50', slider: true }],
  electrics: ({ turned }) => [
    { kind: 'resistor', a: '1', b: '2', ohms: Math.max(END, (OHMS * Number(turned)) / 100) },
    { kind: 'resistor', a: '2', b: '3', ohms: Math.max(END, (OHMS * (100 - Number(turned))) / 100) },
  ],
  knob: { setting: 'turned', sweep: SWEEP },
  svg: ({ turned }) => svg.replace('rotate(0 ', `rotate(${(Number(turned) / 100 - 0.5) * SWEEP} `),
}
