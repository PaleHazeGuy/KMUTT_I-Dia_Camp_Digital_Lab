import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'RGB LED',
    alsoCalled: 'light lamp color',
    pins: {
      red: { name: 'Red (+)', about: 'Lights the red part. Connect it toward + through its own resistor.' },
      cathode: { name: 'Common Cathode (−)', about: 'The longest leg on a real one. All three colors share it. Connect it to GND.' },
      green: { name: 'Green (+)', about: 'Lights the green part. Connect it toward + through its own resistor.' },
      blue: { name: 'Blue (+)', about: 'Lights the blue part. Connect it toward + through its own resistor.' },
    },
  },
  th: {
    name: 'LED RGB',
    alsoCalled: 'หลอดไฟ ไฟ แอลอีดี สามสี แดง เขียว น้ำเงิน',
    pins: {
      red: { name: 'แดง (+)', about: 'ทำให้สีแดงติด ต่อไปทางขั้ว + ผ่านตัวต้านทานของมันเอง' },
      cathode: { name: 'แคโทดร่วม (−)', about: 'ขาที่ยาวที่สุดของตัวจริง ทั้งสามสีใช้ร่วมกัน ต่อเข้ากับ GND' },
      green: { name: 'เขียว (+)', about: 'ทำให้สีเขียวติด ต่อไปทางขั้ว + ผ่านตัวต้านทานของมันเอง' },
      blue: { name: 'น้ำเงิน (+)', about: 'ทำให้สีน้ำเงินติด ต่อไปทางขั้ว + ผ่านตัวต้านทานของมันเอง' },
    },
  },
}
