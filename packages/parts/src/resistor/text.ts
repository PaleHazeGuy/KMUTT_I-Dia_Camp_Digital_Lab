import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Resistor',
    pins: {
      '1': { name: 'Leg 1', about: 'A resistor works the same both ways around.' },
      '2': { name: 'Leg 2', about: 'A resistor works the same both ways around.' },
    },
    settings: {
      ohms: { label: 'Resistance', options: { '220': '220 Ω', '330': '330 Ω', '1000': '1 kΩ', '10000': '10 kΩ' } },
    },
  },
}
