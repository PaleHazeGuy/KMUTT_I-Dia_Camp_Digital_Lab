import type { PartDefinition } from '../types'
import { HOLES } from './holes'

export const text: PartDefinition['text'] = {
  en: {
    name: 'Breadboard',
    alsoCalled: 'protoboard holes',
    pins: Object.fromEntries(
      HOLES.map(({ id, column, strip }) => {
        if (strip.endsWith('positive')) return [id, { name: '+ Rail', about: 'Every hole along this red line is joined. Use it for +.' }]
        if (strip.endsWith('negative')) return [id, { name: '− Rail', about: 'Every hole along this blue line is joined. Use it for −.' }]
        return [id, { name: id, about: `The five holes ${strip.split(' ')[0]} in column ${column} are joined.` }]
      }),
    ),
  },
  th: {
    name: 'เบรดบอร์ด',
    alsoCalled: 'โพรโทบอร์ด โปรโตบอร์ด โฟโต้บอร์ด แผงต่อวงจร',
    pins: Object.fromEntries(
      HOLES.map(({ id, column, strip }) => {
        if (strip.endsWith('positive')) return [id, { name: 'ราง +', about: 'ทุกรูตามเส้นสีแดงนี้ต่อถึงกัน ใช้สำหรับ +' }]
        if (strip.endsWith('negative')) return [id, { name: 'ราง −', about: 'ทุกรูตามเส้นสีน้ำเงินนี้ต่อถึงกัน ใช้สำหรับ −' }]
        return [id, { name: id, about: `ห้ารู ${strip.split(' ')[0]} ในแถวที่ ${column} ต่อถึงกัน` }]
      }),
    ),
  },
}
