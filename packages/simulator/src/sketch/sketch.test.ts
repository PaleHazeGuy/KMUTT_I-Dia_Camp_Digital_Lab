import { describe, expect, test } from 'vitest'
import { Board } from './board'
import { compile } from './compile'
import { Machine } from './machine'

function start(code: string, volts: Record<string, number> = {}) {
  const { program, problem } = compile(code)
  if (!program) throw new Error(`${problem?.code} ${problem?.name} ${problem?.hint}: ${code.slice(problem?.from, problem?.to)}`)
  return new Machine(program, new Board((pin) => volts[pin] ?? 0))
}

/** What a sketch prints when these lines are its setup. */
function print(lines: string, before = '') {
  const machine = start(`${before}\nvoid setup() { Serial.begin(1000000); ${lines} }\nvoid loop() {}`)
  machine.run(1e6)
  if (machine.problem) return machine.problem.code
  return machine.board.printed.trim().split('\n').join(' ')
}

const problem = (code: string) => {
  const found = compile(code).problem
  return found && [found.code, code.slice(found.from, found.to), found.name, found.hint]
}
const inSetup = (lines: string) => problem(`void setup() { ${lines} }\nvoid loop() {}`)

test('blink turns pin 13 on and off every second', () => {
  const machine = start(`
    int led = 13;
    void setup() { pinMode(led, OUTPUT); }
    void loop() {
      digitalWrite(led, HIGH);
      delay(1000);
      digitalWrite(led, LOW);
      delay(1000);
    }`)
  const levels = Array.from({ length: 5 }, () => {
    machine.run(500_000)
    return machine.board.look(machine.time).D13.level
  })
  expect(levels).toEqual([1, 1, 0, 0, 1])
})

describe('numbers work like on the board', () => {
  test.each([
    ['Serial.println(7 / 2); Serial.println(7 / 2.0); Serial.println(7 % 4);', '3 3.50 3'],
    ['int a = 32767; a++; Serial.println(a);', '-32768'],
    ['byte b = 250; b += 10; Serial.println(b);', '4'],
    ['Serial.println(200 * 200); Serial.println(200L * 200);', '-25536 40000'],
    ['unsigned long t = 0; t--; Serial.println(t);', '4294967295'],
    ['Serial.println(1 + 2 * 3 - (4 - 1)); Serial.println(-7 / 2);', '4 -3'],
    ['Serial.println(255, HEX); Serial.println(5, BIN); Serial.println(0x1F); Serial.println(0b101); Serial.println(B11);', 'FF 101 31 5 3'],
    ['Serial.println(3.14159); Serial.println(3.14159, 4); Serial.println((int) 3.9); Serial.println(float(1) / 3);', '3.14 3.1416 3 0.33'],
    ["char c = 'A'; Serial.println(c); Serial.println(c + 1); c++; Serial.println(c);", 'A 66 B'],
    ['Serial.println(5 > 3 && 2 > 3 || !false); Serial.println(1 << 4 | 1); Serial.println(6 & 3);', '1 17 2'],
  ])('%s', (lines, expected) => expect(print(lines)).toBe(expected))
})

describe('the language', () => {
  test.each([
    ['for (int i = 0; i < 5; i++) { if (i == 1) continue; if (i == 4) break; Serial.println(i); }', '0 2 3'],
    ['int i = 3; while (i > 0) Serial.println(i--); do { i++; } while (i < 5); Serial.println(i);', '3 2 1 5'],
    ['int x = 2; switch (x) { case 1: Serial.println("one"); case 2: Serial.println("two"); case 3: Serial.println("three"); break; default: Serial.println("other"); }', 'two three'],
    ['int a[] = {4, 5, 6}; int sum = 0; for (int i = 0; i < sizeof(a) / sizeof(a[0]); i++) sum += a[i]; Serial.println(sum);', '15'],
    ['int g[2][3] = {{1, 2, 3}, {4, 5, 6}}; g[1][2] *= 2; Serial.println(g[1][2]); Serial.println(g[0][1]++); Serial.println(g[0][1]);', '12 2 3'],
    ['String s = "Hi"; s += 5; s = s + "!" + 2.5; Serial.println(s); Serial.println(s.length()); Serial.println(s == "Hi5!2.50");', 'Hi5!2.50 8 1'],
    ['int a = 1, b = 2; { int a = 5; b = a; } Serial.println(a + b); Serial.println(a > b ? "big" : "small");', '6 small'],
    ['Serial.println(map(512, 0, 1023, 0, 255)); Serial.println(constrain(300, 0, 255)); Serial.println(max(2, 7)); Serial.println(abs(-4));', '127 255 7 4'],
  ])('%s', (lines, expected) => expect(print(lines)).toBe(expected))

  test('functions, in any order', () => {
    expect(print('Serial.println(twice(21)); fill(list); Serial.println(list[2]); Serial.println(fact(7L));', `
      #define SIZE 3 // of the list
      const int COUNT = SIZE;
      int list[COUNT];
      long fact(long n) { return n < 2 ? 1 : n * fact(n - 1); }
      void fill(int numbers[]) { for (int i = 0; i < SIZE; i++) numbers[i] = i * 10; }
      int twice(int x) { return x * 2; }`)).toBe('42 20 5040')
  })

  test('static variables keep their value', () => {
    expect(print('count(); count(); Serial.println(count());', 'int count() { static int n = 10; n++; return n; }')).toBe('13')
  })
})

describe('pins', () => {
  const pins = (code: string, time = 20_000) => {
    const machine = start(code)
    machine.run(time)
    return machine.board.look(machine.time)
  }

  test('analogWrite only dims the pins with a ~', () => {
    const { D9, D8 } = pins('void setup() { analogWrite(9, 51); analogWrite(8, 51); } void loop() {}')
    expect([D9.level, D8.level]).toEqual([0.2, 0])
  })

  test('blinking too fast to see looks dim', () => {
    const { D7 } = pins(`void setup() { pinMode(7, OUTPUT); }
      void loop() { digitalWrite(7, HIGH); delayMicroseconds(250); digitalWrite(7, LOW); delayMicroseconds(750); }`)
    expect(D7.level).toBeGreaterThan(0.2)
    expect(D7.level).toBeLessThan(0.3)
  })

  test('HIGH without pinMode only turns on the weak resistor', () => {
    expect(pins('void setup() { digitalWrite(7, HIGH); } void loop() {}').D7).toEqual({ mode: 'pullup', level: 0 })
  })

  test('reads voltages', () => {
    const machine = start('void setup() { Serial.begin(9600); Serial.print(digitalRead(2)); Serial.print(digitalRead(3)); Serial.print(analogRead(A1)); } void loop() {}', { D2: 5, A1: 2.5 })
    machine.run(1e5)
    expect(machine.board.printed).toBe('10512')
  })
})

describe('a pin with nothing connected', () => {
  const read = (setup: string, reading: string, volts: number | null = null, delay = 7) => {
    const { program } = compile(`void setup() { Serial.begin(1000000); ${setup} } void loop() { Serial.println(${reading}); delay(${delay}); }`)
    const machine = new Machine(program!, new Board(() => volts))
    machine.run(3e6)
    return { values: machine.board.printed.trim().split('\n').map(Number), floating: machine.board.floating }
  }
  const share = (values: number[]) => values.filter(Boolean).length / values.length

  test('reads random values, and tells which pin it is', () => {
    // 20 ms is exactly one round of the hum, and still has to jump around
    for (const delay of [7, 20]) {
      const { values, floating } = read('', 'digitalRead(2)', null, delay)
      expect(share(values)).toBeGreaterThan(0.1)
      expect(share(values)).toBeLessThan(0.9)
      expect(floating).toEqual(['D2'])
    }
    const { values, floating } = read('', 'analogRead(A0)')
    expect(new Set(values).size).toBeGreaterThan(50)
    expect(floating).toEqual(['A0'])
  })

  test('INPUT_PULLUP keeps it HIGH, from the first read', () => {
    const { values, floating } = read('pinMode(2, INPUT_PULLUP);', 'digitalRead(2)')
    expect(share(values)).toBe(1)
    expect(floating).toEqual([])
  })

  test('a connected pin is steady', () => {
    expect(new Set(read('', 'analogRead(A0)', 2.5).values)).toEqual(new Set([512]))
    expect(read('', 'digitalRead(2)', 0).floating).toEqual([])
  })

  test('reading it once for randomSeed is fine', () => {
    expect(read('randomSeed(analogRead(A0));', '1').floating).toEqual([])
  })
})

test('a loop that never ends does not hang', () => {
  const machine = start('void setup() { while (true) {} } void loop() {}')
  machine.run(16_000)
  expect(machine.time).toBeGreaterThanOrEqual(16_000)
})

describe('mistakes', () => {
  test.each([
    ['int a = 5\nint b = 6;', 'missingSemicolon', '5'],
    ['pinMode(13, OUTPUT;', 'missing', 'OUTPUT'],
    ['digitalwrite(13, HIGH);', 'unknownFunction', 'digitalwrite(13, HIGH)', 'digitalwrite', 'digitalWrite'],
    ['digitalWrite(13, high);', 'unknownName', 'high', 'high', 'HIGH'],
    ['pinMode(13);', 'argumentCount', 'pinMode(13)', 'pinMode', '2'],
    ['ledd = 3;', 'unknownName', 'ledd'],
    ['int a = 1; int a = 2;', 'nameTaken', 'a'],
    ['String word = "hi";', 'nameTaken', 'word', 'word'],
    ['const int a = 1; a = 2;', 'constant', 'a'],
    ['int a = "hi";', 'wrongType', '"hi"', 'text', 'number'],
    ['Serial.println("hi");', 'serialBegin', 'Serial.println("hi")'],
    ['Serial.begin(9600); Serial.printn(1);', 'unknownMethod', 'Serial.printn(1)', 'Serial.printn', 'print'],
    ['Serial.begin(9600); Serial.println("a" + 1);', 'textPlus', '"a" + 1'],
    ['tone(8, 440);', 'notYet', 'tone(8, 440)'],
    ['String s = "hi;', 'openText', '"hi; }'],
    ['int a = delay(5);', 'noValue', 'delay(5)'],
    ['break;', 'outsideLoop', 'break;'],
    ['int *p;', 'notSupported', '*'],
    ['int n = 3; int a[n];', 'arraySize', 'n'],
    ['5 = 3;', 'notAssignable', '5'],
  ])('%s', (lines, ...expected) => expect(inSetup(lines)?.slice(0, expected.length)).toEqual(expected))

  test('missing braces point at the one that was never closed', () => {
    const code = 'void setup() {\n  pinMode(13, OUTPUT);\n\nvoid loop() {\n}'
    const found = compile(code).problem!
    expect([found.code, found.from]).toEqual(['notClosed', code.indexOf('{')])
  })

  test.each([
    ['void setup() {}', 'unknownFunction', '', 'loop'],
    ['', 'unknownFunction', '', 'setup'],
    ['digitalWrite(13, HIGH);', 'needsFunction', 'digitalWrite'],
    ['#include <Servo.h>\nvoid setup() {} void loop() {}', 'noLibrary', '#include <Servo.h>', 'Servo.h'],
    ['Void setup() {} void loop() {}', 'unknownName', 'Void', 'Void', 'void'],
  ])('%s', (code, ...expected) => expect(problem(code)?.slice(0, expected.length)).toEqual(expected))

  test('while running', () => {
    expect(print('int a[3]; int i = 3; a[i] = 1;')).toBe('outOfArray')
    expect(print('int zero = 0; Serial.println(5 / zero);')).toBe('divideByZero')
    expect(print('pinMode(42, OUTPUT);')).toBe('noSuchPin')
    expect(print('dig(1);', 'int dig(int x) { return dig(x + 1); }')).toBe('tooDeep')
  })
})
