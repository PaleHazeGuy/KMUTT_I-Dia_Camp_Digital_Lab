import { placePins, checkBeforeUpload, defaultSettings, findPart } from '.'
import { isPlugged, type Circuit, type PinRef } from '@digital-lab/simulator'
import { describe, expect, test } from 'vitest'

const blink = (pin: number | string) => `void setup() { pinMode(${pin}, OUTPUT); } void loop() { digitalWrite(${pin}, HIGH); delay(1000); digitalWrite(${pin}, LOW); delay(1000); }`

/** `uno.D12 r.1` is a wire. `r` is a resistor, `led`, `button`, `pot` and `rgb` are what they say. */
function circuitOf(wires: string[], types: Record<string, string> = {}): Circuit {
  const TYPES: Record<string, string> = { uno: 'arduino-uno', r: 'resistor', led: 'led', button: 'push-button', pot: 'potentiometer', rgb: 'rgb-led', ...types }
  const ref = (text: string): PinRef => ({ partId: text.split('.')[0], pin: text.split('.')[1] })
  const ids = [...new Set(['uno', ...wires.flatMap((wire) => wire.split(' ').map((end) => ref(end).partId))])]
  return {
    parts: ids.map((id, index) => ({ id, type: TYPES[id], x: index * 2000, y: 0, rotation: 0, settings: defaultSettings(findPart(TYPES[id])!) })),
    wires: wires.map((wire, index) => ({ id: String(index), from: ref(wire.split(' ')[0]), to: ref(wire.split(' ')[1]), corners: [], color: 'red' })),
  }
}
const ledOn = (pin: string) => [`uno.${pin} r.1`, 'r.2 led.anode', 'led.cathode uno.GND-D']
const check = (circuit: Circuit, code: string) => checkBeforeUpload(circuit, 'uno', code)

describe('before an upload', () => {
  test('all is well', () => {
    expect(check(circuitOf(ledOn('D12')), blink(12))).toEqual([])
    // The board has its own light on 13
    expect(check(circuitOf([]), blink(13))).toEqual([])
    expect(check(circuitOf([]), 'void setup() { randomSeed(analogRead(A0)); Serial.begin(9600); } void loop() { Serial.println(random(9)); delay(100); }')).toEqual([])
  })

  test('the LED is on another pin than in the code', () => {
    const finding = { kind: 'otherPin', partId: 'led', pin: 'D12' }
    expect(check(circuitOf(ledOn('D12')), blink(13))).toEqual([{ ...finding, used: 'D13' }])
    expect(check(circuitOf(ledOn('D12')), blink(8))).toEqual([{ ...finding, used: 'D8' }])
    expect(check(circuitOf(ledOn('D12')), `const int LED = 8; ${blink('LED')}`)).toEqual([{ ...finding, used: 'D8' }])
  })

  test('works through a breadboard, and does not mix up parts that share GND', () => {
    const at = (type: string, x = 0, y = 0) => ({ id: type, type, x, y, rotation: 0, settings: defaultSettings(findPart(type)!) })
    const holes = placePins(findPart('breadboard')!, {}, at('breadboard'))
    const hole = (id: string) => holes.find((pin) => pin.id === id)!
    const rail = holes.find(({ id }) => !/^[a-j]\d+$/.test(id))!.id
    const wire = (id: string, from: string, to: string) => ({ id, from: { partId: from.split('.')[0], pin: from.split('.')[1] }, to: { partId: to.split('.')[0], pin: to.split('.')[1] }, corners: [], color: 'red' as const })
    const circuit: Circuit = {
      parts: [{ ...at('arduino-uno', 3000), id: 'uno' }, at('breadboard'), at('led', hole('a5').x, hole('a5').y), at('push-button', hole('f20').x, hole('f20').y)],
      wires: [
        wire('1', 'uno.D12', 'r.1'), wire('2', 'r.2', 'breadboard.b5'), wire('3', 'breadboard.b6', `breadboard.${rail}`),
        wire('4', 'uno.D2', 'breadboard.g20'), wire('5', 'breadboard.g22', 'uno.GND-P1'),
      ],
    }
    circuit.parts.push({ ...at('resistor', 5000), id: 'r' })
    expect(circuit.wires.every(({ from, to }) => isPlugged(from) && isPlugged(to))).toBe(true)
    const code = 'void setup() { pinMode(12, OUTPUT); pinMode(2, INPUT_PULLUP); } void loop() { digitalWrite(12, !digitalRead(2)); }'
    // The rail does not go to GND yet
    expect(check(circuit, code)).toEqual([{ kind: 'neverLights', partId: 'led', pin: 'D12' }])
    const last = holes.filter(({ id }) => findPart('breadboard')!.electrics({}).some((it) => it.kind === 'join' && it.pins.includes(rail) && it.pins.includes(id))).at(-1)!.id
    circuit.wires.push(wire('6', `breadboard.${last}`, 'uno.GND-D'))
    expect(check(circuit, code)).toEqual([])
    expect(check(circuit, code.replaceAll('12', '9'))).toEqual([{ kind: 'otherPin', partId: 'led', pin: 'D12', used: 'D9' }])
  })

  test('things that break a real board', () => {
    expect(check(circuitOf(['uno.5V uno.GND-P1']), blink(13))).toEqual([{ kind: 'short' }])
    expect(check(circuitOf(['uno.D8 uno.GND-D']), blink(8))).toEqual([{ kind: 'short' }])
    // Only when the button is pressed
    expect(check(circuitOf(['uno.5V button.A1', 'button.B1 uno.GND-P1']), blink(13))).toEqual([{ kind: 'short' }])
    expect(check(circuitOf(['uno.D12 led.anode', 'led.cathode uno.GND-D']), blink(12))).toEqual([{ kind: 'burns', partId: 'led' }])
  })

  test('an LED that can never light up', () => {
    const backwards = ['uno.D12 r.1', 'r.2 led.cathode', 'led.anode uno.GND-D']
    expect(check(circuitOf(backwards), blink(12))).toEqual([{ kind: 'neverLights', partId: 'led', pin: 'D12' }])
    // From 5V into the pin is fine, it lights when the pin is LOW
    expect(check(circuitOf(['uno.D12 r.1', 'r.2 led.cathode', 'led.anode uno.5V']), blink(12))).toEqual([])
  })

  test('forgotten pinMode, empty pins and unused parts', () => {
    expect(check(circuitOf(ledOn('D12')), 'void setup() {} void loop() { digitalWrite(12, HIGH); delay(9); }')).toEqual([{ kind: 'noPinMode', pin: 'D12' }])
    expect(check(circuitOf([]), blink(7))).toEqual([{ kind: 'nothingThere', pin: 'D7' }])
    expect(check(circuitOf(ledOn('D12')), 'void setup() {} void loop() {}')).toEqual([{ kind: 'unused', partId: 'led', pin: 'D12' }])
  })

  test('buttons and knobs', () => {
    const button = ['uno.D2 button.A1', 'button.B1 uno.GND-D']
    const read = (pin: number) => `void setup() { pinMode(${pin}, INPUT_PULLUP); } void loop() { if (digitalRead(${pin}) == LOW) delay(5); }`
    expect(check(circuitOf(button), read(2))).toEqual([])
    expect(check(circuitOf(button), read(3))).toEqual([{ kind: 'otherPin', partId: 'button', pin: 'D2', used: 'D3' }])
    const pot = ['uno.GND-P1 pot.1', 'uno.A0 pot.2', 'uno.5V pot.3']
    const knob = (pin: string) => `void setup() { Serial.begin(9600); } void loop() { Serial.println(analogRead(${pin})); delay(99); }`
    expect(check(circuitOf(pot), knob('A0'))).toEqual([])
    expect(check(circuitOf(pot), knob('A1'))).toEqual([{ kind: 'otherPin', partId: 'pot', pin: 'A0', used: 'A1' }])
  })

  test('something that only happens after pressing a button is also used', () => {
    const circuit = circuitOf([...ledOn('D12'), 'uno.D2 button.A1', 'button.B1 uno.GND-P1'])
    const code = 'void setup() { pinMode(12, OUTPUT); pinMode(2, INPUT_PULLUP); } void loop() { while (digitalRead(2) == HIGH) {} digitalWrite(12, HIGH); delay(60000); digitalWrite(12, LOW); }'
    expect(check(circuit, code)).toEqual([])
  })

  test('the RGB LED with a knob, and all of it is quick', () => {
    const circuit = circuitOf(
      [...['D9 a red', 'D10 b green', 'D11 c blue'].flatMap((line) => { const [pin, r, color] = line.split(' '); return [`uno.${pin} ${r}.1`, `${r}.2 rgb.${color}`] }), 'rgb.cathode uno.GND-D', 'uno.GND-P1 pot.1', 'uno.A0 pot.2', 'uno.5V pot.3'],
      { a: 'resistor', b: 'resistor', c: 'resistor' },
    )
    const start = performance.now()
    expect(check(circuit, 'void setup() { for (int p = 9; p < 12; p++) pinMode(p, OUTPUT); } void loop() { int k = analogRead(A0); analogWrite(9, k / 4); analogWrite(10, 255 - k / 4); analogWrite(11, k / 8); delay(10); }')).toEqual([])
    expect(performance.now() - start).toBeLessThan(400)
  })

  test('says nothing about code the simulator can not run', () => {
    expect(check(circuitOf([]), '#include <Servo.h>\nvoid setup() {} void loop() {}')).toEqual([])
  })
})
