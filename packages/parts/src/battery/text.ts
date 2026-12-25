import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'AA Battery',
    pins: { positive: 'Positive (+)', negative: 'Negative (−)' },
    settings: {
      cells: { label: 'Cells', options: { '1': '1 (1.5 V)', '2': '2 (3 V)' } },
    },
  },
}
