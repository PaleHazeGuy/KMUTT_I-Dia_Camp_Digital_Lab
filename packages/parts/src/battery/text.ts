import type { PartDefinition } from '../types'

export const text: PartDefinition['text'] = {
  en: {
    name: 'AA Battery',
    alsoCalled: 'power cell',
    pins: {
      positive: { name: 'Positive (+)', about: 'Current leaves the battery here and goes around the circuit.' },
      negative: { name: 'Negative (−)', about: 'Current comes back to the battery here.' },
    },
    settings: {
      cells: { label: 'Cells', options: { '1': '1 (1.5 V)', '2': '2 (3 V)' } },
    },
  },
  th: {
    name: 'ถ่าน AA',
    alsoCalled: 'แบตเตอรี่ แบต ไฟ',
    pins: {
      positive: { name: 'ขั้วบวก (+)', about: 'กระแสไฟออกจากถ่านตรงนี้ แล้ววิ่งไปรอบวงจร' },
      negative: { name: 'ขั้วลบ (−)', about: 'กระแสไฟกลับเข้าถ่านตรงนี้' },
    },
    settings: {
      cells: { label: 'จำนวนก้อน', options: { '1': '1 (1.5 V)', '2': '2 (3 V)' } },
    },
  },
}
