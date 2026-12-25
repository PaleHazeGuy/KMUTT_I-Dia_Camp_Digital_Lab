import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Slide Switch',
    alsoCalled: 'on off toggle',
    pins: {
      L: { name: 'Left', about: 'Joined to the middle pin when the switch is on the left.' },
      COM: { name: 'Common (Middle)', about: 'Always used. The switch joins it to the left or right pin.' },
      R: { name: 'Right', about: 'Joined to the middle pin when the switch is on the right.' },
    },
    settings: {
      position: { label: 'Position', options: { left: 'Left', right: 'Right' } },
    },
  },
  th: {
    name: 'สวิตช์เลื่อน',
    alsoCalled: 'สวิทช์ เปิดปิด',
    pins: {
      L: { name: 'ขาซ้าย', about: 'ต่อถึงขากลางเมื่อสวิตช์อยู่ทางซ้าย' },
      COM: { name: 'ขาร่วม (กลาง)', about: 'ต้องใช้เสมอ สวิตช์จะต่อขานี้เข้ากับขาซ้ายหรือขาขวา' },
      R: { name: 'ขาขวา', about: 'ต่อถึงขากลางเมื่อสวิตช์อยู่ทางขวา' },
    },
    settings: {
      position: { label: 'ตำแหน่ง', options: { left: 'ซ้าย', right: 'ขวา' } },
    },
  },
}
