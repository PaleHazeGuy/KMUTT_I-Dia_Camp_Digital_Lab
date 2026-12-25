import { SketchError, type Place } from './problem'

export interface Token extends Place {
  kind: 'name' | 'number' | 'text' | 'char' | 'symbol' | 'end'
  text: string
}

const SYMBOLS = [
  ...['<<=', '>>=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='],
  ...'+-*/%=<>!&|^~?:;,.(){}[]',
]

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', "'": "'", '"': '"' }

/** Cuts code into words and symbols. Also fills in every #define. */
export function tokenize(code: string): Token[] {
  const defines = new Map<string, Token[]>()
  const tokens: Token[] = []
  let at = 0

  const read = (end: number): Token[] => {
    const found: Token[] = []
    while (at < end) {
      const rest = code.slice(at, end)
      const from = at
      const space = /^(\s+|\/\/[^\n]*)/.exec(rest)
      if (space) {
        at += space[0].length
        continue
      }
      if (rest.startsWith('/*')) {
        const close = rest.indexOf('*/')
        if (close < 0) throw new SketchError('openComment', { from, to: from + 2 })
        at += close + 2
        continue
      }
      if (rest[0] === '#') {
        const line = /^#[^\n]*/.exec(rest)![0]
        directive(line, from)
        at = from + line.length
        continue
      }
      const add = (kind: Token['kind'], length: number, text = rest.slice(0, length)) => {
        at += length
        found.push({ kind, text, from, to: at })
      }
      const word = /^[A-Za-z_]\w*/.exec(rest)?.[0]
      const number = /^(0[xX][\da-fA-F]+|0[bB][01]+|\d*\.\d+([eE][+-]?\d+)?|\d+\.?([eE][+-]?\d+)?)[uUlLfF]*/.exec(rest)?.[0]
      if (word) {
        const value = defines.get(word)
        if (value) {
          at += word.length
          // Problems should point here, not at the #define
          found.push(...value.map((token) => ({ ...token, from, to: at })))
        } else add('name', word.length)
      } else if (number) add('number', number.length)
      else if (rest[0] === '"' || rest[0] === "'") {
        const quoted = (rest[0] === '"' ? /^"((?:[^"\\\n]|\\.)*)"/ : /^'((?:[^'\\\n]|\\.)*)'/).exec(rest)
        if (!quoted) throw new SketchError('openText', { from, to: from + /^[^\n]*/.exec(rest)![0].length }, rest[0])
        add(rest[0] === '"' ? 'text' : 'char', quoted[0].length, quoted[1].replace(/\\(.)/g, (_, letter) => ESCAPES[letter] ?? letter))
      } else {
        const symbol = SYMBOLS.find((other) => rest.startsWith(other))
        if (!symbol) throw new SketchError('badCharacter', { from, to: from + 1 }, rest[0], '“”‘’'.includes(rest[0]) ? '"' : undefined)
        add('symbol', symbol.length)
      }
    }
    return found
  }

  const directive = (line: string, from: number) => {
    const place = { from, to: from + line.length }
    const define = /^#\s*define\s+([A-Za-z_]\w*)(\(?)/.exec(line)
    if (define && !define[2]) {
      at = from + define[0].length
      defines.set(define[1], read(place.to))
      return
    }
    const library = /^#\s*include\s*[<"]([^>"]*)[>"]?/.exec(line)?.[1]
    if (library === 'Arduino.h') return
    if (library) throw new SketchError('noLibrary', place, library)
    throw new SketchError('notSupported', place, line.split(/\s/)[0])
  }

  tokens.push(...read(code.length))
  // Points at the last character, so there is something to underline
  tokens.push({ kind: 'end', text: '', from: Math.max(0, code.trimEnd().length - 1), to: code.trimEnd().length })
  return tokens
}
