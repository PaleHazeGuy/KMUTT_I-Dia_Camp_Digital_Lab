import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Slide Switch',
    pins: { L: 'Left', COM: 'Common (middle)', R: 'Right' },
    settings: {
      position: { label: 'Position', options: { left: 'Left', right: 'Right' } },
    },
  },
}
