import { PIN_COUNT, pinName, type Element } from '@digital-lab/simulator'
import type { PartDefinition } from '../types'
import drawing from './arduino-uno.svg?raw'
import { text } from './text'

const GROUNDS = ['GND-P1', 'GND-P2', 'GND-D']

/** Every pin that code can use. */
const IO = Array.from({ length: PIN_COUNT }, (_, pin) => pinName(pin))
/** A real pin has about 25. With less, a pin joined straight to GND counts as the mistake it is. */
const PIN_OHMS = 8

/** Powered over USB. */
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
  board: { ground: 'GND-P1', power: '5V' },
  electrics: (_, pins) => [
    { kind: 'battery', plus: '5V', minus: 'GND-P1', volts: 5, ohms: 0.5 },
    { kind: 'battery', plus: '3V3', minus: 'GND-P1', volts: 3.3, ohms: 0.5 },
    // What the board itself uses, about 50 mA
    { kind: 'resistor', a: '5V', b: 'GND-P1', ohms: 100 },
    { kind: 'join', pins: GROUNDS, hidden: true },
    { kind: 'join', pins: ['5V', 'IOREF'], hidden: true },
    ...IO.map((pin): Element => {
      const { mode, level } = pins?.[pin] ?? { mode: 'input', level: 0 }
      if (mode === 'output') return { kind: 'battery', plus: pin, minus: 'GND-P1', volts: 5 * level, ohms: PIN_OHMS }
      if (mode === 'pullup') return { kind: 'battery', plus: pin, minus: 'GND-P1', volts: 5, ohms: 35_000 }
      // An input only measures, so almost nothing goes in
      return { kind: 'resistor', a: pin, b: 'GND-P1', ohms: 1e8 }
    }),
  ],
  // USB gives about 500 mA
  limit: { amps: 0.5, then: 'shorts' },
  live: (current, pins) => ({ '--power': current ? '1' : '0', '--pin-13': String(Math.sqrt(pins?.D13?.level ?? 0)) }),
  svg: () => drawing,
}
