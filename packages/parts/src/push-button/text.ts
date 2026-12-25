import type { PartDefinition } from '../types'

const left = 'Always joined to the other left leg. Pressing the button joins it to the right side.'
const right = 'Always joined to the other right leg. Pressing the button joins it to the left side.'
const thaiLeft = 'ต่อถึงขาซ้ายอีกขาตลอดเวลา เมื่อกดปุ่มจะต่อถึงด้านขวาด้วย'
const thaiRight = 'ต่อถึงขาขวาอีกขาตลอดเวลา เมื่อกดปุ่มจะต่อถึงด้านซ้ายด้วย'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Push Button',
    alsoCalled: 'switch press',
    pins: {
      A1: { name: 'Left Side, Top', about: left },
      A2: { name: 'Left Side, Bottom', about: left },
      B1: { name: 'Right Side, Top', about: right },
      B2: { name: 'Right Side, Bottom', about: right },
    },
  },
  th: {
    name: 'ปุ่มกด',
    alsoCalled: 'สวิตช์ สวิทช์ กดติดปล่อยดับ',
    pins: {
      A1: { name: 'ด้านซ้าย ขาบน', about: thaiLeft },
      A2: { name: 'ด้านซ้าย ขาล่าง', about: thaiLeft },
      B1: { name: 'ด้านขวา ขาบน', about: thaiRight },
      B2: { name: 'ด้านขวา ขาล่าง', about: thaiRight },
    },
  },
}
