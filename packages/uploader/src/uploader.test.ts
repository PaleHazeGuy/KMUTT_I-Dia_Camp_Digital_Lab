import { describe, expect, test } from 'vitest'
import { baudOf, firstMistake, flash, listen, toCpp, type BoardPort } from '.'
import { readHex } from './hex'

const row = (at: number, bytes: number[]) => `:${[bytes.length, at >> 8, at & 0xff, 0, ...bytes, 0].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`
const program = Array.from({ length: 300 }, (_, index) => (index * 7) & 0xff)
const hex = [...Array.from({ length: 19 }, (_, index) => row(index * 16, program.slice(index * 16, index * 16 + 16))), ':00000001FF'].join('\r\n')

/** An Uno with the program that receives uploads. */
function fakeUno({ speed = 115_200, chip = [0x1e, 0x95, 0x0f], forgetful = false } = {}) {
  const memory = new Uint8Array(32_768).fill(0xff)
  let output: ReadableStreamDefaultController<Uint8Array> | null = null
  let [baud, address, listening, blinking, left] = [0, 0, false, false, false]
  let input: number[] = []
  const reply = (...bytes: number[]) => output!.enqueue(Uint8Array.from([0x14, ...bytes, 0x10]))
  const handle = () => {
    while (input.length) {
      const length = input[0] === 0x64 ? 5 + input[1] * 256 + input[2] : { 0x55: 4, 0x74: 5 }[input[0]] ?? 2
      if (input.length < length) return
      const [kind, a, b, , ...rest] = input.splice(0, length)
      if (kind === 0x55) address = (a + b * 256) * 2
      if (kind === 0x64) memory.set(forgetful ? rest.slice(0, 50) : rest.slice(0, -1), address)
      if (kind === 0x51) left = true
      if (kind === 0x74) reply(...memory.slice(address, address + a * 256 + b))
      else if (kind === 0x75) reply(...chip)
      else reply()
    }
  }
  const port: BoardPort = {
    readable: null,
    writable: null,
    getInfo: () => ({ usbVendorId: 0x2341 }),
    async open({ baudRate }) {
      if (port.readable) throw new Error('already open')
      baud = baudRate
      input = []
      port.readable = new ReadableStream({ start: (controller) => void (output = controller) })
      port.writable = new WritableStream({
        write(bytes) {
          if (!listening || baud !== speed) return
          input.push(...bytes)
          if (blinking) input = input.slice(0, 3)
          else handle()
        },
      })
    },
    async close() {
      port.readable = port.writable = null
    },
    async setSignals({ dataTerminalReady }) {
      listening = false
      // The old program prints until the reset
      if (!dataTerminalReady) return output?.enqueue(Uint8Array.from([0xc0, 0x14, 0x38]))
      listening = blinking = true
      setTimeout(() => {
        blinking = false
        // Half a message makes it give up and start the program
        if (input.length % 2) listening = false
        else handle()
      }, 330)
    },
  }
  return { port, memory, print: (text: string) => output!.enqueue(new TextEncoder().encode(text)), unplug: () => { const old = output!; port.readable = port.writable = null; old.error(new Error('gone')) }, hasLeft: () => left }
}

describe('sending to the board', () => {
  test('writes the program and starts it', async () => {
    const uno = fakeUno()
    const progress: number[] = []
    await flash(uno.port, hex, (done) => progress.push(done))
    expect([...uno.memory.slice(0, 300)]).toEqual(program)
    expect(uno.memory[300]).toBe(0xff)
    expect(progress.at(-1)).toBe(1)
    expect(uno.hasLeft()).toBe(true)
    expect(uno.port.readable).toBeNull()
  })

  test('also finds a copy with the slower speed', async () => {
    const uno = fakeUno({ speed: 57_600 })
    await flash(uno.port, hex, () => {})
    expect([...uno.memory.slice(0, 300)]).toEqual(program)
  })

  test('says what is wrong, and lets go of the port', async () => {
    for (const [code, uno] of Object.entries({ noAnswer: fakeUno({ speed: 1 }), wrongChip: fakeUno({ chip: [0x1e, 0x98, 0x01] }), badWrite: fakeUno({ forgetful: true }) })) {
      await expect(flash(uno.port, hex, () => {})).rejects.toMatchObject({ code })
      expect(uno.port.readable).toBeNull()
    }
    const uno = fakeUno()
    await uno.port.open({ baudRate: 9600 })
    await expect(flash(uno.port, hex, () => {})).rejects.toMatchObject({ code: 'portBusy' })
    await expect(flash(fakeUno().port, row(0x7e00, [1]), () => {})).rejects.toMatchObject({ code: 'tooBig' })
  }, 15_000)

  test('shows what the board prints until the cable is out', async () => {
    const uno = fakeUno()
    let text = ''
    const lost = new Promise<void>((done) => void listen(uno.port, 9600, (part) => (text += part), done).then(() => {
      uno.print('Knob: ')
      uno.print('12\n')
      setTimeout(uno.unplug, 20)
    }))
    await lost
    expect(text).toBe('Knob: 12\n')
  })
})

test('reads hex files', () => {
  expect([...readHex(`${row(0, [1, 2])}\n${row(4, [5])}\n:00000001FF`)]).toEqual([1, 2, 0xff, 0xff, 5])
})

describe('making C++ from a sketch', () => {
  test('functions can be used before they are written', () => {
    const cpp = toCpp('int led = 13; // void no() {\n\nvoid setup() {\n  blink(3);\n}\nvoid loop() { if (led) { } }\nint *blink(int times, String name) {\n  return 0;\n}\nint half(int a = 2) { return a / 2; }')
    expect(cpp).toContain('void setup();\nvoid loop();\nint * blink(int times, String name);\n#line 3 "sketch"\nvoid setup() {')
    expect(cpp).not.toContain('no();')
    expect(cpp).not.toContain('int half(int a = 2);')
  })

  test('finds the speed of Serial', () => {
    expect(baudOf('void setup() { Serial.begin(115200); }')).toBe(115200)
    expect(baudOf('const long SPEED = 57600;\nvoid setup() { Serial.begin(SPEED); }')).toBe(57600)
    expect(baudOf('// Serial.begin(300)\nvoid setup() {}')).toBe(9600)
  })

  test('finds the first mistake of the compiler', () => {
    expect(firstMistake(["sketch: In function 'void setup()':", "sketch:4:3: error: 'Srvo' was not declared in this scope", 'sketch:9:1: error: other'])).toEqual({ line: 4, message: "'Srvo' was not declared in this scope" })
    expect(firstMistake(['main.cpp:(.text.main+0x2): undefined reference to `loop\''])?.message).toBe('undefined reference to `loop\'')
    expect(firstMistake([])).toBeNull()
  })
})
