import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Potentiometer',
    alsoCalled: 'knob dial pot variable resistor',
    pins: {
      '1': { name: 'Left End', about: 'Connect it to GND. The middle pin gets closer to it when you turn the knob left.' },
      '2': { name: 'Middle (Signal)', about: 'Its voltage follows the knob. Connect it to an analog pin like A0.' },
      '3': { name: 'Right End', about: 'Connect it to 5V. The middle pin gets closer to it when you turn the knob right.' },
    },
    settings: {
      turned: { label: 'Knob', options: {} },
    },
  },
  th: {
    name: 'ตัวต้านทานปรับค่าได้',
    alsoCalled: 'ปุ่มหมุน โพเทนชิโอมิเตอร์ วอลุ่ม',
    pins: {
      '1': { name: 'ขาซ้าย', about: 'ต่อเข้ากับ GND เมื่อหมุนไปทางซ้าย ค่าของขากลางจะเข้าใกล้ขานี้' },
      '2': { name: 'ขากลาง (สัญญาณ)', about: 'แรงดันเปลี่ยนตามการหมุน ต่อเข้ากับขาแอนะล็อก เช่น A0' },
      '3': { name: 'ขาขวา', about: 'ต่อเข้ากับ 5V เมื่อหมุนไปทางขวา ค่าของขากลางจะเข้าใกล้ขานี้' },
    },
    settings: {
      turned: { label: 'ปุ่มหมุน', options: {} },
    },
  },
}
