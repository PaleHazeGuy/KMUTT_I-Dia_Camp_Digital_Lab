import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'AA Battery',
    pins: {
      positive: { name: 'Positive (+)', about: 'Current leaves the battery here and goes around the circuit.' },
      negative: { name: 'Negative (−)', about: 'Current comes back to the battery here.' },
    },
    settings: {
      cells: { label: 'Cells', options: { '1': '1 (1.5 V)', '2': '2 (3 V)' } },
    },
  },
}
