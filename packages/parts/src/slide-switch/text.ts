import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Slide Switch',
    pins: {
      L: { name: 'Left', about: 'Joined to the middle pin when the switch is on the left.' },
      COM: { name: 'Common (Middle)', about: 'Always used. The switch joins it to the left or right pin.' },
      R: { name: 'Right', about: 'Joined to the middle pin when the switch is on the right.' },
    },
    settings: {
      position: { label: 'Position', options: { left: 'Left', right: 'Right' } },
    },
  },
}
