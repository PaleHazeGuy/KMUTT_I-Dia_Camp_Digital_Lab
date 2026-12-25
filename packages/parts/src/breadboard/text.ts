import type { PartDefinition } from '../types'
import { HOLES } from './holes'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Breadboard',
    pins: Object.fromEntries(
      HOLES.map(({ id, column, strip }) => {
        if (strip.endsWith('positive')) return [id, { name: '+ Rail', about: 'Every hole along this red line is joined. Use it for +.' }]
        if (strip.endsWith('negative')) return [id, { name: '− Rail', about: 'Every hole along this blue line is joined. Use it for −.' }]
        return [id, { name: id, about: `The five holes ${strip.split(' ')[0]} in column ${column} are joined.` }]
      }),
    ),
  },
}
