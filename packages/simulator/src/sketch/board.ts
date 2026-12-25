/** What code does to one pin of an Arduino. */
export interface PinState {
  mode: 'input' | 'pullup' | 'output'
  /** How much of the time an output is HIGH, from 0 to 1. */
  level: number
}

/** By pin name, like D13 or A0. */
export type PinStates = Record<string, PinState>

export const PIN_COUNT = 20
const PWM_PINS = [3, 5, 6, 9, 10, 11]

/** Pins 14 to 19 are the analog pins. */
export const pinName = (pin: number) => (pin < 14 ? `D${pin}` : `A${pin - 14}`)

/** The pins and the serial port, as the sketch sees them. */
export class Board {
  /** Characters printed since the last look. */
  printed = ''
  baud = 0
  private pins = Array.from({ length: PIN_COUNT }, () => ({ mode: 'input' as PinState['mode'], level: 0, changes: 0, since: 0, total: 0 }))
  private lookedAt = 0

  /** `voltageAt` gives the volts on a pin. */
  constructor(private readonly voltageAt: (pin: string) => number) {}

  setMode(pin: number, mode: PinState['mode'], now: number) {
    this.change(pin, now, this.pins[pin].level)
    this.pins[pin].mode = mode
  }

  digitalWrite(pin: number, high: boolean, now: number) {
    const { mode } = this.pins[pin]
    if (mode === 'output') this.change(pin, now, high ? 1 : 0)
    // Like on the real chip: HIGH on an input only turns on the weak resistor inside
    else this.setMode(pin, high ? 'pullup' : 'input', now)
  }

  analogWrite(pin: number, value: number, now: number) {
    this.setMode(pin, 'output', now)
    const level = Math.min(255, Math.max(0, value)) / 255
    // Pins without a ~ can only be on or off
    this.change(pin, now, PWM_PINS.includes(pin) ? level : level < 0.5 ? 0 : 1)
  }

  digitalRead(pin: number) {
    const { mode, level } = this.pins[pin]
    return mode === 'output' ? level > 0 : this.voltageAt(pinName(pin)) > 2.5
  }

  analogRead(pin: number) {
    return Math.min(1023, Math.max(0, Math.floor((this.voltageAt(pinName(pin)) / 5) * 1024)))
  }

  /** The pins since the last look. One that went on and off very fast counts as partly on. */
  look(now: number): PinStates {
    const length = now - this.lookedAt
    const states = this.pins.map((pin, index) => {
      const average = (pin.total + pin.level * (now - pin.since)) / length
      const level = pin.changes > 1 && length ? Math.round(average * 64) / 64 : pin.level
      Object.assign(pin, { changes: 0, since: now, total: 0 })
      return [pinName(index), { mode: pin.mode, level: pin.mode === 'output' ? level : 0 }] as const
    })
    this.lookedAt = now
    return Object.fromEntries(states)
  }

  private change(pin: number, now: number, level: number) {
    const state = this.pins[pin]
    if (level === state.level) return
    state.total += state.level * (now - state.since)
    state.since = now
    state.level = level
    state.changes++
  }
}
