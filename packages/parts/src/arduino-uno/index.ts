import type { PartDefinition } from '../types'
import drawing from './arduino-uno.svg?raw'
import { text } from './text'

const GROUNDS = ['GND-P1', 'GND-P2', 'GND-D']

/** Powered over USB. The digital and analog pins do nothing without code. */
export const arduinoUno: PartDefinition = {
  type: 'arduino-uno',
  text,
  pins: [
    ...['SCL', 'SDA', 'AREF', 'GND-D', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'],
    ...['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'],
    ...['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND-P1', 'GND-P2', 'VIN'],
    ...['A0', 'A1', 'A2', 'A3', 'A4', 'A5'],
  ],
  contact: 'female',
  wireColors: { '5V': 'red', '3V3': 'red', 'GND-P1': 'black', 'GND-P2': 'black', 'GND-D': 'black' },
  // Pins are 11 SVG units apart
  scale: 16 / 11,
  electrics: () => [
    { kind: 'battery', plus: '5V', minus: 'GND-P1', volts: 5, ohms: 0.5 },
    { kind: 'battery', plus: '3V3', minus: 'GND-P1', volts: 3.3, ohms: 0.5 },
    // What the board itself uses, about 50 mA
    { kind: 'resistor', a: '5V', b: 'GND-P1', ohms: 100 },
    { kind: 'join', pins: GROUNDS, hidden: true },
    { kind: 'join', pins: ['5V', 'IOREF'], hidden: true },
  ],
  // USB gives about 500 mA
  limit: { amps: 0.5, then: 'shorts' },
  live: (current) => ({ '--power': current ? '1' : '0' }),
  svg: () => drawing,
}
