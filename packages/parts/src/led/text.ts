import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'LED',
    pins: {
      anode: { name: 'Anode (+)', about: 'The longer leg on a real LED. Connect it toward +.' },
      cathode: { name: 'Cathode (−)', about: 'The shorter leg on a real LED, by the flat side. Connect it toward −.' },
    },
  },
}
