import type { PartDefinition } from '../types'
import svg from './rgb-led.svg?raw'
import { text } from './text'

/** `volts` is what each color needs. `full` is the amps at which it is fully bright, chosen so three equal resistors give white. */
const COLORS = {
  red: { volts: 1.8, full: 0.02 },
  green: { volts: 2.7, full: 0.0144 },
  blue: { volts: 2.7, full: 0.0144 },
}

export const rgbLed: PartDefinition = {
  type: 'rgb-led',
  text,
  pins: ['red', 'cathode', 'green', 'blue'],
  contact: 'male',
  wireColors: { red: 'red', cathode: 'black', green: 'green', blue: 'blue' },
  scale: 16 / 29,
  electrics: () => Object.entries(COLORS).map(([anode, { volts }]) => ({ kind: 'led', anode, cathode: 'cathode', volts, ohms: 20 })),
  limit: { amps: 0.04, then: 'burns' },
  live: (_current, _pins, into) => {
    // The square root is about how eyes and screens turn light into brightness
    const levels = Object.entries(COLORS).map(([pin, { full }]) => Math.sqrt(Math.min(1, Math.max(0, into?.[pin] ?? 0) / full)))
    const glow = Math.max(...levels)
    return {
      '--glow': glow.toFixed(2),
      '--light': glow ? `rgb(${levels.map((level) => Math.round((level / glow) * 255)).join(' ')})` : 'white',
    }
  },
  svg: () => svg,
}
