import type { PartDefinition } from '../types'

const left = 'Always joined to the other left leg. Pressing the button joins it to the right side.'
const right = 'Always joined to the other right leg. Pressing the button joins it to the left side.'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Push Button',
    pins: {
      A1: { name: 'Left Side, Top', about: left },
      A2: { name: 'Left Side, Bottom', about: left },
      B1: { name: 'Right Side, Top', about: right },
      B2: { name: 'Right Side, Bottom', about: right },
    },
  },
}
