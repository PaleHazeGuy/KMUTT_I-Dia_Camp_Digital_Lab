import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'LED',
    pins: {
      anode: { name: 'Anode (+)', about: 'The longer leg on a real LED. Connect it toward +.' },
      cathode: { name: 'Cathode (−)', about: 'The shorter leg on a real LED, by the flat side. Connect it toward −.' },
    },
  },
  th: {
    name: 'LED',
    pins: {
      anode: { name: 'แอโนด (+)', about: 'ขาที่ยาวกว่าของ LED จริง ต่อไปทางขั้ว +' },
      cathode: { name: 'แคโทด (−)', about: 'ขาที่สั้นกว่าของ LED จริง อยู่ด้านที่ขอบแบน ต่อไปทางขั้ว −' },
    },
  },
}
