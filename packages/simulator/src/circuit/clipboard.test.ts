import { expect, test } from 'vitest'
import { copyTogether, duplicate, type Circuit, type Wire } from '..'

const part = (id: string, x: number) => ({ id, type: 'led', x, y: 0, rotation: 0, settings: {} })
const wire = (id: string, from: Wire['from'], to: Wire['to']): Wire => ({ id, from, to, corners: [{ x: 8, y: 8 }], color: 'red' })
const leg = (partId: string) => ({ partId, pin: 'anode' })
const spot = { x: 32, y: 0, out: { x: 0, y: 1 }, contact: 'male' as const }

const circuit: Circuit = {
  parts: [part('a', 0), part('b', 16), part('c', 32)],
  wires: [wire('ab', leg('a'), leg('b')), wire('bc', leg('b'), leg('c'))],
}
const copy = (...ids: string[]) => copyTogether(circuit, ids, () => spot)
const idsOf = ({ parts, wires }: Circuit) => [...parts, ...wires].map(({ id }) => id)

test('wires between copied parts come along, others only when selected', () => {
  expect(idsOf(copy('a', 'b'))).toEqual(['a', 'b', 'ab'])
  expect(idsOf(copy('a'))).toEqual(['a'])
  expect(copy('b', 'bc').wires).toEqual([wire('bc', leg('b'), spot)])
  expect(copy('ab').wires).toEqual([wire('ab', spot, spot)])
})

test('a pasted copy is moved and connected to itself, not to the original', () => {
  let count = 0
  const pasted = duplicate(copy('a', 'b'), { x: 16, y: 32 }, () => `new${++count}`)
  expect(pasted.ids).toEqual({ a: 'new1', b: 'new2', ab: 'new3' })
  expect(pasted.circuit).toEqual({
    parts: [{ ...part('new1', 16), y: 32 }, { ...part('new2', 32), y: 32 }],
    wires: [{ ...wire('new3', leg('new1'), leg('new2')), corners: [{ x: 24, y: 40 }] }],
  })
})
