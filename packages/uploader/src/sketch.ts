/** Same length, but comments, texts and lines with # are only spaces. */
const onlyCode = (code: string) =>
  code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|^[ \t]*#[^\n]*/gm, (part) => part.replace(/[^\n]/g, ' '))

/** Also without everything inside { }. */
function topLevel(code: string) {
  let depth = 0
  return [...onlyCode(code)]
    .map((letter) => {
      if (letter === '}') depth = Math.max(0, depth - 1)
      const shown = depth === 0 || letter === '\n' ? letter : ' '
      if (letter === '{') depth++
      return shown
    })
    .join('')
}

/**
 * Turns a sketch into real C++, like the Arduino IDE does: it adds Arduino.h,
 * and a line for every function so they can be used before they are written.
 */
export function toCpp(code: string): string {
  const functions = [...topLevel(code).matchAll(/([A-Za-z_][\w\s*&<>]*[\s*&])([A-Za-z_]\w*)\s*\(([^(){};]*)\)\s*\{/g)]
  const start = functions[0]?.index ?? 0
  const known = functions
    .filter(([, type, , args]) => !/\b(template|struct|class|else|return)\b/.test(type) && !args.includes('='))
    .map(([, type, name, args]) => `${type.trim()} ${name}(${args.trim()});`.replace(/\s+/g, ' '))
  const line = code.slice(0, start).split('\n').length
  return `#include <Arduino.h>\n#line 1 "sketch"\n${code.slice(0, start)}\n${known.join('\n')}\n#line ${line} "sketch"\n${code.slice(start)}\n`
}

/** How fast the sketch talks over Serial. */
export function baudOf(code: string): number {
  const plain = onlyCode(code)
  const speed = /\bSerial\s*\.\s*begin\s*\(\s*(\w+)/.exec(plain)?.[1]
  if (!speed) return 9600
  const value = /^\d/.test(speed) ? speed : new RegExp(`\\b${speed}\\s*=?\\s*(\\d+)`).exec(code)?.[1]
  return Number(value) || 9600
}

/** The first mistake in what the compiler prints. */
export function firstMistake(output: string[]): { message: string; line?: number } | null {
  for (const text of output) {
    const [, line, message] = /^sketch:(\d+):(?:\d+:)? (?:fatal )?error: (.*)$/.exec(text) ?? []
    if (message) return { message, line: Number(line) }
  }
  const other = output.find((text) => /\berror: |undefined reference|multiple definition/.test(text))
  return other ? { message: other.replace(/^.*?(?=undefined reference|multiple definition|error: )/, '') } : null
}
