import { describe, expect, test } from 'vitest'
import { boundsOf, centerOf, GRID, layoutOf, PARTS, defaultSettings, rotateInPlace } from '.'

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

  test('every language names all pins and settings', () => {
    for (const text of Object.values(part.text)) {
      expect(Object.keys(text.pins).sort()).toEqual([...part.pins].sort())
      for (const setting of part.settings ?? [])
        expect(Object.keys(text.settings?.[setting.key].options ?? {}).sort()).toEqual([...setting.options].sort())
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
