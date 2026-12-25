import { SketchError, type Place } from './problem'
import { tokenize, type Token } from './tokens'
import type { NumberType, Type } from './types'

export type Expression = Place &
  (
    | { kind: 'number'; value: number; type: NumberType }
    | { kind: 'text'; value: string }
    | { kind: 'name'; name: string }
    | { kind: 'unary'; op: string; of: Expression }
    | { kind: 'step'; op: '++' | '--'; before: boolean; of: Expression }
    | { kind: 'binary'; op: string; left: Expression; right: Expression }
    | { kind: 'assign'; op: string; target: Expression; value: Expression }
    | { kind: 'choose'; test: Expression; yes: Expression; no: Expression }
    | { kind: 'call'; name: string; args: Expression[] }
    | { kind: 'method'; of: Expression; name: string; args: Expression[] }
    | { kind: 'index'; of: Expression; at: Expression }
    | { kind: 'cast'; type: Type; of: Expression }
    | { kind: 'size'; of: Expression | Type }
    | { kind: 'list'; items: Expression[] }
  )

export interface Variable extends Place {
  name: string
  type: Type
  /** Sizes of an array, from the outside in. null is an empty []. */
  sizes: (Expression | null)[]
  value: Expression | null
  constant: boolean
  keeps: boolean
}

export type Statement = Place &
  (
    | { kind: 'declare'; variables: Variable[] }
    | { kind: 'expression'; value: Expression }
    | { kind: 'if'; test: Expression; yes: Statement; no: Statement | null }
    | { kind: 'while'; test: Expression; body: Statement }
    | { kind: 'do'; test: Expression; body: Statement }
    | { kind: 'for'; first: Statement | null; test: Expression | null; next: Expression | null; body: Statement }
    | { kind: 'switch'; value: Expression; cases: { test: Expression | null; body: Statement[] }[] }
    | { kind: 'break' | 'continue' }
    | { kind: 'return'; value: Expression | null }
    | { kind: 'block'; body: Statement[] }
  )

export interface Routine extends Place {
  name: string
  returns: Type
  parameters: Variable[]
  body: Statement
}

export interface Sketch {
  variables: Variable[]
  routines: Routine[]
}

const TYPES: Record<string, Type> = {
  void: 'void',
  bool: 'bool',
  boolean: 'bool',
  char: 'char',
  byte: 'byte',
  uint8_t: 'byte',
  int8_t: 'char',
  int: 'int',
  short: 'int',
  int16_t: 'int',
  word: 'uint',
  uint16_t: 'uint',
  size_t: 'uint',
  long: 'long',
  int32_t: 'long',
  uint32_t: 'ulong',
  float: 'float',
  double: 'float',
  String: 'String',
}
const TYPE_WORDS = new Set([...Object.keys(TYPES), 'const', 'static', 'unsigned', 'signed', 'volatile'])
const NOT_SUPPORTED = new Set(['struct', 'class', 'enum', 'typedef', 'goto', 'new', 'delete', 'template', 'namespace', 'union', 'auto'])
/** Words with a meaning of their own, so nothing else can be called that. */
const RESERVED = new Set([...TYPE_WORDS, ...NOT_SUPPORTED, 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return'])

/** Weakest first. */
const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']]
const ASSIGN = ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']

export function parse(code: string): Sketch {
  const tokens = tokenize(code)
  let position = 0

  const peek = (ahead = 0): Token => tokens[Math.min(position + ahead, tokens.length - 1)]
  const is = (text: string, ahead = 0) => {
    const token = peek(ahead)
    return token.text === text && (token.kind === 'symbol' || token.kind === 'name')
  }
  const next = () => tokens[position < tokens.length - 1 ? position++ : position]
  const accept = (text: string) => is(text) && !!next()
  const before = () => tokens[Math.max(0, position - 1)]
  const since = (start: Place): Place => ({ from: start.from, to: before().to })

  const unexpected = (): SketchError => {
    const token = peek()
    if (token.kind === 'end') return new SketchError('unexpectedEnd', token)
    return new SketchError(NOT_SUPPORTED.has(token.text) ? 'notSupported' : 'unexpected', token, token.text)
  }

  const expect = (text: string) => {
    if (accept(text)) return
    // Right after the last word is where it should have been typed
    throw new SketchError(text === ';' ? 'missingSemicolon' : 'missing', before(), text)
  }

  const close = (text: string, open: Token) => {
    if (accept(text)) return
    if (peek().kind === 'end' || text === '}') throw new SketchError('notClosed', open, open.text, text)
    throw new SketchError('missing', before(), text)
  }

  const nameOf = () => {
    const token = peek()
    if (token.kind !== 'name' || RESERVED.has(token.text)) throw unexpected()
    return next()
  }

  /** Easy to get wrong, because words like `word` are types too. */
  const newName = () => {
    if (RESERVED.has(peek().text) && peek().kind === 'name') throw new SketchError('nameTaken', peek(), peek().text)
    return nameOf()
  }

  const startsType = (ahead = 0) => peek(ahead).kind === 'name' && TYPE_WORDS.has(peek(ahead).text)

  const readType = () => {
    const words: string[] = []
    // `String(5)` and `int(x)` are not declarations, but those never get here
    while (startsType() && !(words.some((word) => word in TYPES) && !['long', 'int', 'const'].includes(peek().text))) words.push(next().text)
    const names = words.filter((word) => word in TYPES)
    let type: Type = names.length ? TYPES[names.includes('long') ? 'long' : names[0]] : 'int'
    if (words.includes('unsigned')) type = ({ int: 'uint', long: 'ulong', char: 'byte' } as Record<string, Type>)[type as string] ?? type
    if (is('*')) {
      if (type !== 'char') throw new SketchError('notSupported', peek(), '*')
      next()
      type = 'text'
    }
    if (is('&')) throw new SketchError('notSupported', peek(), '&')
    return { type, constant: words.includes('const'), keeps: words.includes('static') }
  }

  /** The rest of a variable, after its type and name. */
  const variable = (base: ReturnType<typeof readType>, name: Token): Variable => {
    const sizes: Variable['sizes'] = []
    while (is('[')) {
      const open = next()
      sizes.push(is(']') ? null : expression())
      close(']', open)
    }
    const value = accept('=') ? (is('{') ? list() : assignment()) : null
    return { ...base, name: name.text, sizes, value, from: name.from, to: name.to }
  }

  const list = (): Expression => {
    const open = next()
    const items: Expression[] = []
    while (!is('}')) {
      items.push(is('{') ? list() : assignment())
      if (!accept(',')) break
    }
    close('}', open)
    return { kind: 'list', items, ...since(open) }
  }

  const declaration = (): Statement => {
    const start = peek()
    const base = readType()
    const variables: Variable[] = []
    do variables.push(variable(base, newName()))
    while (accept(','))
    expect(';')
    return { kind: 'declare', variables, ...since(start) }
  }

  const test = () => {
    if (!is('(')) throw new SketchError('missing', before(), '(')
    const open = next()
    const value = expression()
    close(')', open)
    return value
  }

  const statement = (): Statement => {
    const start = peek()
    if (is('{')) return block()
    if (accept(';')) return { kind: 'block', body: [], ...since(start) }
    if (startsType() && !is('(', 1)) return declaration()
    if (accept('if')) {
      const check = test()
      const yes = statement()
      return { kind: 'if', test: check, yes, no: accept('else') ? statement() : null, ...since(start) }
    }
    if (accept('while')) return { kind: 'while', test: test(), body: statement(), ...since(start) }
    if (accept('do')) {
      const body = statement()
      expect('while')
      const check = test()
      expect(';')
      return { kind: 'do', test: check, body, ...since(start) }
    }
    if (accept('for')) {
      if (!is('(')) throw new SketchError('missing', before(), '(')
      const open = next()
      const first = accept(';') ? null : startsType() ? declaration() : simple()
      const check = is(';') ? null : expression()
      expect(';')
      const step = is(')') ? null : expression()
      close(')', open)
      return { kind: 'for', first, test: check, next: step, body: statement(), ...since(start) }
    }
    if (accept('switch')) {
      const value = test()
      if (!is('{')) throw new SketchError('missing', before(), '{')
      const open = next()
      const cases: { test: Expression | null; body: Statement[] }[] = []
      while (is('case') || is('default')) {
        const check = next().text === 'case' ? expression() : null
        expect(':')
        const body: Statement[] = []
        while (!is('case') && !is('default') && !is('}') && peek().kind !== 'end') body.push(statement())
        cases.push({ test: check, body })
      }
      close('}', open)
      return { kind: 'switch', value, cases, ...since(start) }
    }
    if (is('break') || is('continue')) {
      const kind = next().text as 'break' | 'continue'
      expect(';')
      return { kind, ...since(start) }
    }
    if (accept('return')) {
      const value = is(';') ? null : expression()
      expect(';')
      return { kind: 'return', value, ...since(start) }
    }
    return simple()
  }

  const simple = (): Statement => {
    const start = peek()
    const value = expression()
    expect(';')
    return { kind: 'expression', value, ...since(start) }
  }

  const block = (): Statement => {
    const open = next()
    const body: Statement[] = []
    while (!is('}') && peek().kind !== 'end') {
      // A function inside a function means the one before it was never closed
      if (startsType() && peek(1).kind === 'name' && is('(', 2) && (is(')', 3) || startsType(3))) throw new SketchError('notClosed', open, '{', '}')
      body.push(statement())
    }
    close('}', open)
    return { kind: 'block', body, ...since(open) }
  }

  const expression = (): Expression => assignment()

  const assignment = (): Expression => {
    const target = choice()
    if (peek().kind !== 'symbol' || !ASSIGN.includes(peek().text)) return target
    const op = next().text
    const value = assignment()
    return { kind: 'assign', op, target, value, from: target.from, to: value.to }
  }

  const choice = (): Expression => {
    const check = binary(0)
    if (!accept('?')) return check
    const yes = assignment()
    expect(':')
    const no = assignment()
    return { kind: 'choose', test: check, yes, no, from: check.from, to: no.to }
  }

  const binary = (level: number): Expression => {
    if (level === LEVELS.length) return unary()
    let left = binary(level + 1)
    while (peek().kind === 'symbol' && LEVELS[level].includes(peek().text)) {
      const op = next().text
      const right = binary(level + 1)
      left = { kind: 'binary', op, left, right, from: left.from, to: right.to }
    }
    return left
  }

  const unary = (): Expression => {
    const start = peek()
    if (is('++') || is('--')) {
      const op = next().text as '++' | '--'
      return { kind: 'step', op, before: true, of: unary(), ...since(start) }
    }
    if (is('!') || is('-') || is('+') || is('~')) return { kind: 'unary', op: next().text, of: unary(), ...since(start) }
    if (is('*') || is('&')) throw new SketchError('notSupported', start, start.text)
    if (is('(') && startsType(1)) {
      const open = next()
      const { type } = readType()
      close(')', open)
      return { kind: 'cast', type, of: unary(), ...since(start) }
    }
    return after(primary())
  }

  const after = (value: Expression): Expression => {
    if (is('[')) {
      const open = next()
      const at = expression()
      close(']', open)
      return after({ kind: 'index', of: value, at, from: value.from, to: before().to })
    }
    if (accept('.')) {
      const name = nameOf().text
      if (!is('(')) throw new SketchError('missing', before(), '(')
      return after({ kind: 'method', of: value, name, args: args(), from: value.from, to: before().to })
    }
    if (is('++') || is('--')) {
      const op = next().text as '++' | '--'
      return { kind: 'step', op, before: false, of: value, from: value.from, to: before().to }
    }
    return value
  }

  const args = (): Expression[] => {
    const open = next()
    const found: Expression[] = []
    if (!is(')'))
      do found.push(assignment())
      while (accept(','))
    close(')', open)
    return found
  }

  const primary = (): Expression => {
    const token = peek()
    if (token.kind === 'number') return { kind: 'number', ...readNumber(next().text), from: token.from, to: token.to }
    if (token.kind === 'char') return { kind: 'number', value: next().text.charCodeAt(0) || 0, type: 'char', from: token.from, to: token.to }
    if (token.kind === 'text') {
      let value = ''
      while (peek().kind === 'text') value += next().text
      return { kind: 'text', value, ...since(token) }
    }
    if (is('(')) {
      const open = next()
      const value = expression()
      close(')', open)
      return { ...value, ...since(open) }
    }
    if (accept('sizeof')) {
      const open = peek()
      expect('(')
      const of = startsType() ? readType().type : expression()
      close(')', open)
      return { kind: 'size', of, ...since(token) }
    }
    if (startsType() && is('(', 1)) {
      const { type } = readType()
      const [of, ...more] = args()
      if (!of || more.length) throw new SketchError('argumentCount', since(token), token.text, '1')
      return { kind: 'cast', type, of, ...since(token) }
    }
    const { text: name } = nameOf()
    // F("text") saves memory on a real board and means the same
    if (name === 'F' && is('(')) return { ...args()[0], ...since(token) }
    return is('(') ? { kind: 'call', name, args: args(), ...since(token) } : { kind: 'name', name, from: token.from, to: token.to }
  }

  const sketch: Sketch = { variables: [], routines: [] }
  while (peek().kind !== 'end') {
    if (accept(';')) continue
    if (is('}')) throw new SketchError('unexpected', peek(), '}')
    // Something like `digitalWrite(13, HIGH);` outside of setup and loop
    if (!startsType()) {
      if (peek().kind === 'name' && !RESERVED.has(peek().text) && ['(', '=', '.'].some((symbol) => is(symbol, 1)))
        throw new SketchError('needsFunction', peek(), peek().text)
      throw peek().kind === 'name' && peek(1).kind === 'name' && !NOT_SUPPORTED.has(peek().text)
        ? new SketchError('unknownName', peek(), peek().text, [...TYPE_WORDS].find((word) => word.toLowerCase() === peek().text.toLowerCase()))
        : unexpected()
    }
    const base = readType()
    const name = newName()
    if (is('(')) {
      const open = next()
      const parameters: Variable[] = []
      if (is('void') && is(')', 1)) next()
      if (!is(')'))
        do {
          if (!startsType()) throw unexpected()
          parameters.push(variable(readType(), newName()))
        } while (accept(','))
      close(')', open)
      // Only announces a function that comes later. We find those anyway
      if (accept(';')) continue
      if (!is('{')) throw new SketchError('missing', before(), '{')
      sketch.routines.push({ name: name.text, returns: base.type, parameters, body: block(), from: name.from, to: name.to })
      continue
    }
    sketch.variables.push(variable(base, name))
    while (accept(',')) sketch.variables.push(variable(base, newName()))
    expect(';')
  }
  return sketch
}

function readNumber(text: string): { value: number; type: NumberType } {
  const hex = /^0x/i.test(text)
  const suffix = /[uUlL]+$/.exec(text)?.[0].toLowerCase() ?? ''
  if (!hex && /[.eEfF]/.test(text.replace(/^0b/i, ''))) return { value: Math.fround(parseFloat(text)), type: 'float' }
  const digits = text.slice(0, text.length - suffix.length)
  // A leading 0 means octal, like in C++
  const value = /^0\d/.test(digits) ? parseInt(digits, 8) : Number(digits)
  const long = suffix.includes('l') || value > (hex || suffix ? 0xffff : 0x7fff)
  const unsigned = suffix.includes('u') || value > (long ? 0x7fffffff : 0x7fff)
  return { value, type: long ? (unsigned ? 'ulong' : 'long') : unsigned ? 'uint' : 'int' }
}
