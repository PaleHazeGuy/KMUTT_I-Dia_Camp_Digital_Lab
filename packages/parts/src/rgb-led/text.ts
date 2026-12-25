import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'RGB LED',
    pins: {
      red: { name: 'Red (+)', about: 'Lights the red part. Connect it toward + through its own resistor.' },
      cathode: { name: 'Common Cathode (−)', about: 'The longest leg on a real one. All three colors share it. Connect it to GND.' },
      green: { name: 'Green (+)', about: 'Lights the green part. Connect it toward + through its own resistor.' },
      blue: { name: 'Blue (+)', about: 'Lights the blue part. Connect it toward + through its own resistor.' },
    },
  },
}
