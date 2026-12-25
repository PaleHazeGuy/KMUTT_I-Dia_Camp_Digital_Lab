import { describe, expect, test } from 'vitest'
import { boundsOf, centerOf, defaultSettings, findPart, flipInPlace, GRID, layoutOf, PARTS, placePins, rotateInPlace } from '.'

test('part types are unique', () => {
  expect(new Set(PARTS.map((part) => part.type)).size).toBe(PARTS.length)
})

describe.each(PARTS)('$type', (part) => {
  const defaults = defaultSettings(part)
  const variants = [
    defaults,
    ...(part.settings ?? []).flatMap((setting) =>
      setting.options.map((option) => ({ ...defaults, [setting.key]: option })),
    ),
  ]

  test('every pin exists in the drawing', () => {
    for (const settings of variants) {
      const { pins } = layoutOf(part, settings)
      expect(pins[0]).toMatchObject({ x: 0, y: 0 })
      expect(new Set(pins.map((pin) => `${pin.x},${pin.y}`)).size).toBe(part.pins.length)
    }
  })

  test('default settings are valid options', () => {
    for (const setting of part.settings ?? [])
      expect(setting.options).toContain(setting.default)
  })

  test('pressing it gives valid settings', () => {
    for (const settings of variants)
      for (const setting of part.settings ?? [])
        expect(setting.options).toContain({ ...settings, ...part.press?.(settings) }[setting.key])
  })

  test('every language names all pins and settings', () => {
    for (const text of Object.values(part.text)) {
      expect(Object.keys(text.pins).sort()).toEqual([...part.pins].sort())
      for (const setting of part.settings ?? [])
        expect(Object.keys(text.settings?.[setting.key].options ?? {}).sort()).toEqual(setting.slider ? [] : [...setting.options].sort())
    }
  })

  test('bounds follow the rotation', () => {
    const flat = boundsOf(part, defaults, { x: 0, y: 0, rotation: 0 })
    const turned = boundsOf(part, defaults, { x: 0, y: 0, rotation: 1 })
    expect(turned.right - turned.left).toBeCloseTo(flat.bottom - flat.top)
    expect(turned.bottom - turned.top).toBeCloseTo(flat.right - flat.left)
    expect(turned.top).toBeCloseTo(flat.left)
  })

  test('four rotations return to the start, on the grid', () => {
    const start = { x: 32, y: 48, rotation: 0 }
    const center = centerOf(part, defaults)
    let place = start
    for (let i = 0; i < 4; i++) {
      place = rotateInPlace(place, center)
      expect(Math.abs(place.x % GRID)).toBe(0)
      expect(Math.abs(place.y % GRID)).toBe(0)
    }
    expect(place).toEqual(start)
  })
})

test('flipping an LED swaps its legs, and only an LED can', () => {
  expect(PARTS.filter(({ flips }) => flips).map(({ type }) => type)).toEqual(['led'])
  const led = findPart('led')!
  const spots = (part: Parameters<typeof flipInPlace>[1]) => placePins(led, part.settings, part).map(({ x, y }) => ({ x, y }))
  for (const rotation of [0, 1, 2, 3]) {
    const before = { x: 32, y: 48, rotation, settings: {} }
    const after = { ...before, ...flipInPlace(led, before) }
    expect(spots(after)).toEqual(spots(before).reverse())
    expect(spots({ ...after, ...flipInPlace(led, after) })).toEqual(spots(before))
  }
})

test('wires leave the pins away from the part', () => {
  const outOf = (type: string, settings: Record<string, string>, rotation: number) =>
    placePins(findPart(type)!, settings, { x: 0, y: 0, rotation }).map(({ out }) => [out.x + 0, out.y + 0])
  expect(outOf('led', {}, 0)).toEqual([[0, 1], [0, 1]])
  expect(outOf('led', {}, 1)).toEqual([[-1, 0], [-1, 0]])
  expect(outOf('battery', { cells: '2' }, 0)).toEqual([[0, -1], [0, -1]])
  expect(outOf('battery', { cells: '1' }, 0)).toEqual([[0, -1], [0, 1]])
})
