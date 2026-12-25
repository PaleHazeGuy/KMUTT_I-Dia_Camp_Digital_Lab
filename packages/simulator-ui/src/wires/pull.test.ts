import { defaultSettings, findPart } from '@digital-lab/parts'
import { moveTogether, type Circuit } from '@digital-lab/simulator'
import { expect, test } from 'vitest'
import { pinsOf } from './plugs'
import { pullAlong } from './pull'

const part = (id: string, type: string, x: number, y: number) => ({ id, type, x, y, rotation: 0, settings: defaultSettings(findPart(type)!) })
const circuit: Circuit = {
  parts: [part('uno', 'arduino-uno', 0, 480), part('led', 'led', 160, 0)],
  wires: [{ id: 'w', from: { partId: 'led', pin: 'cathode' }, to: { partId: 'uno', pin: 'D12' }, corners: [], color: 'black' }],
}
const tip = [{ wireId: 'w', end: 'to' as const }]
const move = (ids: string[], pulled: typeof tip, x: number, y: number) =>
  pullAlong(circuit, ids, pulled, (old, all) => moveTogether(old, all, { x, y })).wires[0].to

test('a pulled plug comes out and moves along', () => {
  const { x, y } = pinsOf(circuit.parts).find(({ ref }) => ref.partId === 'uno' && ref.pin === 'D12')!
  expect(move(['led', 'w'], tip, 16, -64)).toMatchObject({ x: x + 16, y: y - 64, contact: 'female' })
})

test('it goes into a free pin it lands on', () => {
  expect(move(['led', 'w'], tip, 16, 0)).toEqual({ partId: 'uno', pin: 'D11' })
})

test('it stays plugged in when it is not pulled, when its part moves too, or when nothing moves', () => {
  const home = { partId: 'uno', pin: 'D12' }
  expect(move(['led', 'w'], [], 16, -64)).toEqual(home)
  expect(move(['led', 'w', 'uno'], tip, 16, -64)).toEqual(home)
  expect(pullAlong(circuit, ['led', 'w'], tip, (old, all) => moveTogether(old, all, { x: 0, y: 0 }))).toBe(circuit)
})
