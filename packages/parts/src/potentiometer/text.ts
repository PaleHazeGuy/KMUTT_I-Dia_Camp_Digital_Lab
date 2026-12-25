import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Potentiometer',
    pins: {
      '1': { name: 'Left End', about: 'Connect it to GND. The middle pin gets closer to it when you turn the knob left.' },
      '2': { name: 'Middle (Signal)', about: 'Its voltage follows the knob. Connect it to an analog pin like A0.' },
      '3': { name: 'Right End', about: 'Connect it to 5V. The middle pin gets closer to it when you turn the knob right.' },
    },
    settings: {
      turned: { label: 'Knob', options: {} },
    },
  },
}
