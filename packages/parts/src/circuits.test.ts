import { compile, findShortSpot, solve, type Circuit, type CircuitPart, type PinStates, type Wire } from '@digital-lab/simulator'
import { describe, expect, test } from 'vitest'
import { contactsOf, currentsOf, electricsOf, findPart, GRID, PARTS, placePins, withPluggedIn } from '.'

/** Parts as `id: [type, settings]`, wires as `'battery.positive led.anode'`. */
function build(parts: Record<string, [string, Record<string, string>?]>, wires: string[]) {
  const pinRef = (text: string) => {
    const [partId, pin] = text.split('.')
    return { partId, pin }
  }
  const circuit: Circuit = {
    parts: Object.entries(parts).map(([id, [type, settings = {}]]) => ({ id, type, settings, x: 0, y: 0, rotation: 0 })),
    wires: wires.map((wire, index) => {
      const [from, to] = wire.split(' ').map(pinRef)
      return { id: String(index), from, to, corners: [], color: 'red' }
    }),
  }
  return circuit
}

const run = (...circuit: Parameters<typeof build>) => solve(build(...circuit), electricsOf)

const currents = (...circuit: Parameters<typeof run>) => run(...circuit).parts

const twoCells: [string, Record<string, string>] = ['battery', { cells: '2' }]

test('two cells light an LED', () => {
  const { led, battery } = currents({ battery: twoCells, led: ['led'] }, ['battery.positive led.anode', 'led.cathode battery.negative'])
  expect(led).toBeGreaterThan(0.02)
  expect(battery).toBeCloseTo(led)
})

test('one cell is too weak for an LED', () => {
  const { led } = currents({ battery: ['battery', { cells: '1' }], led: ['led'] }, ['battery.positive led.anode', 'led.cathode battery.negative'])
  expect(led).toBe(0)
})

test('an LED does not light backwards or with a loose leg', () => {
  const parts = { battery: twoCells, led: ['led'] as [string] }
  expect(currents(parts, ['battery.positive led.cathode', 'led.anode battery.negative']).led).toBe(0)
  expect(currents(parts, ['battery.positive led.anode']).led).toBe(0)
  expect(currents(parts, []).led).toBe(0)
})

test('the switch joins the middle pin to one side', () => {
  const lit = (position: string) =>
    currents({ battery: twoCells, switch: ['slide-switch', { position }], led: ['led'] }, [
      'battery.positive switch.COM',
      'switch.L led.anode',
      'led.cathode battery.negative',
    ]).led > 0
  expect(lit('left')).toBe(true)
  expect(lit('right')).toBe(false)
})

test('two LEDs in a row need more than two cells', () => {
  const wires = ['battery.positive a.anode', 'a.cathode b.anode', 'b.cathode battery.negative']
  const weak = currents({ battery: twoCells, a: ['led'], b: ['led'] }, wires)
  expect([weak.a, weak.b]).toEqual([0, 0])

  const strong = currents({ battery: twoCells, more: twoCells, a: ['led'], b: ['led'] }, [
    'battery.positive a.anode',
    'a.cathode b.anode',
    'b.cathode more.negative',
    'more.positive battery.negative',
  ])
  expect(strong.a).toBeGreaterThan(0)
  expect(strong.a).toBeCloseTo(strong.b)
})

test('separate circuits do not affect each other', () => {
  const { a, b } = currents({ one: twoCells, a: ['led'], two: twoCells, b: ['led'] }, [
    'one.positive a.anode',
    'a.cathode one.negative',
    'two.positive b.cathode',
    'b.anode two.negative',
  ])
  expect(a).toBeGreaterThan(0)
  expect(b).toBe(0)
})

test('the same current goes through every wire in a loop, from + to −', () => {
  const { parts, wires } = run({ battery: twoCells, switch: ['slide-switch', { position: 'left' }], led: ['led'] }, [
    'battery.positive switch.COM',
    'led.anode switch.L',
    'led.cathode battery.negative',
  ])
  expect(wires[0]).toBeCloseTo(parts.led)
  expect(wires[1]).toBeCloseTo(-parts.led)
  expect(wires[2]).toBeCloseTo(parts.led)
})

test('no current in wires that lead nowhere', () => {
  const { wires } = run({ battery: twoCells, led: ['led'] }, ['battery.positive led.anode'])
  expect(wires[0]).toBeCloseTo(0)
})

test('a wire from + to − carries a huge current', () => {
  expect(run({ battery: twoCells }, ['battery.positive battery.negative']).wires[0]).toBeCloseTo(10)
})

test('a resistor limits the current', () => {
  const lit = (ohms: string) =>
    currents({ battery: twoCells, r: ['resistor', { ohms }], led: ['led'] }, [
      'battery.positive r.2',
      'r.1 led.anode',
      'led.cathode battery.negative',
    ]).led
  expect(lit('220')).toBeCloseTo(1.2 / 240.3)
  expect(lit('10000')).toBeLessThan(lit('1000'))
  expect(lit('220')).toBeLessThan(findPart('led')!.limit!.amps)
})

test('an LED without a resistor gets too much current', () => {
  const { led } = currents({ battery: twoCells, led: ['led'] }, ['battery.positive led.anode', 'led.cathode battery.negative'])
  expect(led).toBeGreaterThan(findPart('led')!.limit!.amps)
})

describe('breadboard', () => {
  const place = (id: string, type: string, x: number, y: number, settings = {}): CircuitPart => ({ id, type, x, y, rotation: 0, settings })
  const board = place('board', 'breadboard', 0, 0)
  const hole = (id: string) => {
    const { x, y } = placePins(findPart('breadboard')!, {}, board).find((pin) => pin.id === id)!
    return [x, y] as const
  }

  test('has 400 holes on the grid', () => {
    const pins = placePins(findPart('breadboard')!, {}, board)
    expect(pins).toHaveLength(400)
    expect(pins.every(({ x, y }) => x % GRID === 0 && y % GRID === 0)).toBe(true)
  })

  test('joins legs in the same column', () => {
    // The resistor goes from column 5 to 10 and the LED from 10 to 11
    const parts = [board, place('r', 'resistor', ...hole('c5'), { ohms: '220' }), place('led', 'led', ...hole('a10')), place('battery', 'battery', 1600, 1600, { cells: '2' })]
    expect(contactsOf(parts)).toHaveLength(4)
    const wire = (id: string, pin: string, to: string): Wire => ({
      id,
      from: { partId: 'battery', pin },
      to: { partId: 'board', pin: to },
      corners: [],
      color: 'red',
    })
    const solveWith = (minus: string) => {
      const wires = [wire('plus', 'positive', 'e5'), wire('minus', 'negative', minus)]
      return solve({ parts, wires }, electricsOf, contactsOf(parts))
    }
    expect(solveWith('e11').parts.led).toBeCloseTo(1.2 / 240.3)
    expect(solveWith('e11').wires.plus).toBeCloseTo(1.2 / 240.3)
    // The other half of the board is not connected
    expect(solveWith('f11').parts.led).toBe(0)
  })

  test('takes what is plugged in along when it moves', () => {
    const parts = [board, place('in', 'led', ...hole('a10')), place('out', 'led', 1600, 0)]
    expect(withPluggedIn(parts, ['board'])).toEqual(['board', 'in'])
    expect(withPluggedIn(parts, ['in'])).toEqual(['in'])
  })
})

test('current runs along a strip of the breadboard, only between the holes in use', () => {
  const { strips } = run({ battery: twoCells, r: ['resistor', { ohms: '220' }], board: ['breadboard'] }, [
    'battery.positive board.j3',
    'board.f3 r.1',
    'r.2 battery.negative',
  ])
  expect(strips).toHaveLength(1)
  expect(strips[0]).toMatchObject({ partId: 'board', from: 'j3', to: 'f3' })
  expect(strips[0].amps).toBeCloseTo(3 / 220.3)
})

test('finds the place that causes a short circuit', () => {
  const spot = (wires: string[]) => {
    const circuit = build({ battery: twoCells, board: ['breadboard'], switch: ['slide-switch', { position: 'left' }] }, wires)
    const [plus, minus] = ['positive', 'negative'].map((pin) => ({ partId: 'battery', pin }))
    return findShortSpot(circuit, solve(circuit, electricsOf), [], plus, minus)
  }
  expect(spot(['battery.positive battery.negative'])).toEqual({ wireId: '0' })
  // Both wires in the same row
  expect(spot(['battery.positive board.a1', 'battery.negative board.d1'])).toMatchObject({ from: 'd1', to: 'a1' })
  // A jumper between the rails
  expect(
    spot([
      'battery.positive board.top-positive-1',
      'battery.negative board.top-negative-1',
      'board.top-positive-5 board.top-negative-5',
    ]),
  ).toEqual({ wireId: '2' })
  expect(spot(['battery.positive switch.COM', 'switch.L battery.negative'])).toMatchObject({ partId: 'switch' })
  expect(spot(['battery.positive switch.COM', 'switch.R battery.negative'])).toBeNull()
})

describe('arduino', () => {
  const uno: [string] = ['arduino-uno']
  const led = (from: string, ground = 'GND-P1') =>
    currents({ uno, r: ['resistor', { ohms: '220' }], led: ['led'] }, [`uno.${from} r.1`, 'r.2 led.anode', `led.cathode uno.${ground}`]).led

  test('every hole is on the grid', () => {
    const pins = placePins(findPart('arduino-uno')!, {}, { x: 0, y: 0, rotation: 0 })
    expect(pins.filter(({ x, y }) => x % GRID || y % GRID)).toEqual([])
  })

  test('5V and 3.3V power a circuit through any GND', () => {
    expect(led('5V')).toBeCloseTo(3.2 / 240.5, 3)
    expect(led('5V', 'GND-D')).toBeCloseTo(3.2 / 240.5, 3)
    expect(led('3V3', 'GND-P2')).toBeCloseTo(1.5 / 240.5, 3)
    expect(led('D13')).toBe(0)
  })

  test('a normal circuit is fine, but a short is too much', () => {
    const limit = findPart('arduino-uno')!.limit!.amps
    const amps = (...wires: string[]) => currents({ uno, r: ['resistor', { ohms: '220' }] }, wires).uno
    expect(Math.abs(amps())).toBeCloseTo(0.05, 3)
    expect(Math.abs(amps('uno.5V r.1', 'r.2 uno.GND-D'))).toBeLessThan(limit)
    for (const wire of ['uno.5V uno.GND-D', 'uno.3V3 uno.GND-P1', 'uno.IOREF uno.GND-P2', 'uno.5V uno.3V3'])
      expect(Math.abs(amps(wire))).toBeGreaterThan(limit)
  })

  test('the short is in the wire, not in the hidden metal of the board', () => {
    const circuit = build({ uno }, ['uno.IOREF uno.GND-D'])
    const at = (pin: string) => ({ partId: 'uno', pin })
    expect(findShortSpot(circuit, solve(circuit, electricsOf), [], at('5V'), at('GND-P1'))).toEqual({ wireId: '0' })
  })

  describe('running code', () => {
    const pin = (level: number): PinStates => ({ D9: { mode: 'output', level } })
    const wires = ['uno.D9 r.1', 'r.2 led.anode', 'led.cathode uno.GND-D']
    const { parts, ...rest } = build({ uno, r: ['resistor', { ohms: '220' }], led: ['led'] }, wires)
    // Apart, or the legs would sit in the holes of the board
    const circuit = { ...rest, parts: parts.map((part, index) => ({ ...part, x: index * 2000 })) }

    test('a pin that is on lights an LED, dimmer with less time on', () => {
      const led = (level: number) => currentsOf(circuit, { uno: pin(level) }).parts.led
      expect(led(1)).toBeCloseTo(3.2 / 248.5, 3)
      expect(led(0.25)).toBeCloseTo(led(1) / 4, 6)
      expect(led(0)).toBe(0)
    })

    test('a pin joined straight to GND or 5V is a short', () => {
      const amps = (wire: string, level: number) => Math.abs(currentsOf(build({ uno }, [wire]), { uno: pin(level) }).parts.uno)
      const limit = findPart('arduino-uno')!.limit!.amps
      expect(amps('uno.D9 uno.GND-D', 1)).toBeGreaterThan(limit)
      expect(amps('uno.D9 uno.5V', 0)).toBeGreaterThan(limit)
      expect(amps('uno.D9 uno.GND-D', 0)).toBeLessThan(limit)
    })

    test('voltages on pins that listen', () => {
      const volts = (pins: PinStates, ...wires: string[]) => {
        const { uno: at } = currentsOf(build({ uno }, wires), { uno: pins }).volts
        return at.A0 - at['GND-P1']
      }
      expect(volts({})).toBeCloseTo(0)
      expect(volts({}, 'uno.3V3 uno.A0')).toBeCloseTo(3.3, 1)
      expect(volts({ A0: { mode: 'pullup', level: 0 } })).toBeCloseTo(5, 1)
      expect(volts({ A0: { mode: 'pullup', level: 0 } }, 'uno.A0 uno.GND-D')).toBeCloseTo(0)
    })
  })
})

test('the code every board starts with has no mistakes', () => {
  for (const { board, text } of PARTS) if (board) for (const { sketch } of Object.values(text)) expect(compile(sketch!).problem).toBeNull()
})

describe('things to touch', () => {
  const uno = ['arduino-uno'] as [string]

  test('a button only joins its sides while it is pressed', () => {
    const lit = (settings: Record<string, string>) =>
      currents({ battery: twoCells, button: ['push-button', settings], r: ['resistor', { ohms: '220' }], led: ['led'] }, [
        'battery.positive button.A2',
        'button.B1 r.1',
        'r.2 led.anode',
        'led.cathode battery.negative',
      ]).led > 0
    expect(lit({})).toBe(false)
    expect(lit(findPart('push-button')!.hold!)).toBe(true)
  })

  test('a button fits over the gap of a breadboard', () => {
    const at = (type: string, x: number, y: number) => ({ id: type, type, x, y, rotation: 0, settings: {} })
    const board = at('breadboard', 0, 0)
    const f10 = placePins(findPart('breadboard')!, {}, board).find(({ id }) => id === 'f10')!
    const holes = contactsOf([board, at('push-button', f10.x, f10.y)]).map(([, hole]) => hole.pin)
    expect(holes.sort()).toEqual(['e10', 'e12', 'f10', 'f12'])
  })

  test('a knob gives any voltage from GND to 5V, and never shorts the board', () => {
    const turn = (turned: string) => {
      const { volts, parts } = currentsOf(build({ uno, pot: ['potentiometer', { turned }] }, ['uno.GND-P1 pot.1', 'uno.5V pot.3', 'uno.A0 pot.2']))
      expect(Math.abs(parts.uno)).toBeLessThan(0.5)
      return (volts.uno.A0 - volts.uno['GND-P1']) / (volts.uno['5V'] - volts.uno['GND-P1'])
    }
    expect(Math.floor(turn('0') * 1024)).toBe(0)
    expect(turn('50')).toBeCloseTo(0.5, 3)
    expect(Math.floor(turn('100') * 1024)).toBe(1023)
  })

  test('knows when nothing holds a pin at a voltage', () => {
    const floats = (parts: Parameters<typeof build>[0], wires: string[], pins?: PinStates) => {
      const { groups } = currentsOf(build({ uno, ...parts }, wires), pins && { uno: pins })
      return groups.uno.D2 !== groups.uno['GND-P1']
    }
    const button = (pressed?: string) => ({ button: ['push-button', pressed ? { pressed } : {}] as [string, Record<string, string>], r: ['resistor', { ohms: '10000' }] as [string, Record<string, string>] })
    const wires = ['uno.5V button.A1', 'button.B1 uno.D2']
    expect(floats({}, [])).toBe(true)
    expect(floats(button(), wires)).toBe(true)
    expect(floats(button('yes'), wires)).toBe(false)
    // With a resistor to GND it is never loose
    expect(floats(button(), [...wires, 'button.B2 r.1', 'r.2 uno.GND-D'])).toBe(false)
    expect(floats({}, [], { D2: { mode: 'pullup', level: 0 } })).toBe(false)
    // Another battery without a common ground does not count
    expect(floats({ battery: twoCells }, ['battery.positive uno.D2'])).toBe(true)
  })
})

describe('the RGB LED', () => {
  const rgb = findPart('rgb-led')!
  const pins = { red: 'D9', green: 'D10', blue: 'D11' }
  const light = (levels: Partial<Record<keyof typeof pins, number>>) => {
    const names = Object.keys(pins) as (keyof typeof pins)[]
    const parts: Parameters<typeof build>[0] = { uno: ['arduino-uno'], rgb: ['rgb-led'] }
    for (const name of names) parts[name] = ['resistor', { ohms: '220' }]
    const wires = names.flatMap((name) => [`uno.${pins[name]} ${name}.1`, `${name}.2 rgb.${name}`])
    const states = Object.fromEntries(names.map((name) => [pins[name], { mode: 'output', level: levels[name] ?? 0 }])) as PinStates
    const spread = build(parts, [...wires, 'rgb.cathode uno.GND-D'])
    spread.parts.forEach((part, index) => (part.x = index * 1000))
    const { parts: amps, into } = currentsOf(spread, { uno: states })
    const css = rgb.live!(amps.rgb, undefined, into.rgb)
    return { color: css['--light'], glow: Number(css['--glow']), amps: amps.rgb }
  }

  test('lights each color by itself', () => {
    expect(light({ red: 1 }).color).toBe('rgb(255 0 0)')
    expect(light({ green: 1 }).color).toBe('rgb(0 255 0)')
    expect(light({ blue: 1 }).color).toBe('rgb(0 0 255)')
    expect(light({}).glow).toBe(0)
  })

  test('mixes colors, also dimmed ones', () => {
    const mixed = (levels: Parameters<typeof light>[0]) => light(levels).color.match(/\d+/g)!.map(Number)
    expect(Math.min(...mixed({ red: 1, green: 1, blue: 1 }))).toBeGreaterThan(245)
    const [red, green, blue] = mixed({ red: 1, green: 0.25 })
    expect([red, blue]).toEqual([255, 0])
    expect(green).toBeGreaterThan(100)
    expect(green).toBeLessThan(150)
    expect(light({ red: 0.1 }).glow).toBeLessThan(light({ red: 1 }).glow)
  })

  test('is safe with resistors', () => {
    expect(light({ red: 1, green: 1, blue: 1 }).amps).toBeLessThan(rgb.limit!.amps)
  })
})
