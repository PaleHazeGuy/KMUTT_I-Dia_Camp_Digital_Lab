import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Resistor',
    alsoCalled: 'ohm',
    pins: {
      '1': { name: 'Leg 1', about: 'A resistor works the same both ways around.' },
      '2': { name: 'Leg 2', about: 'A resistor works the same both ways around.' },
    },
    settings: {
      ohms: { label: 'Resistance', options: { '220': '220 Ω', '330': '330 Ω', '1000': '1 kΩ', '10000': '10 kΩ' } },
    },
  },
  th: {
    name: 'ตัวต้านทาน',
    alsoCalled: 'โอห์ม รีซิสเตอร์ อาร์',
    pins: {
      '1': { name: 'ขา 1', about: 'ตัวต้านทานต่อด้านไหนก็ได้ ทำงานเหมือนกัน' },
      '2': { name: 'ขา 2', about: 'ตัวต้านทานต่อด้านไหนก็ได้ ทำงานเหมือนกัน' },
    },
    settings: {
      ohms: { label: 'ความต้านทาน', options: { '220': '220 Ω', '330': '330 Ω', '1000': '1 kΩ', '10000': '10 kΩ' } },
    },
  },
}
