/** What can be wrong with a sketch. The words for each one are in the UI's dictionary. */
export type ProblemCode =
  | 'badCharacter'
  | 'openText'
  | 'openComment'
  | 'missingSemicolon'
  | 'missing'
  | 'notClosed'
  | 'unexpected'
  | 'unexpectedEnd'
  | 'notSupported'
  | 'notYet'
  | 'noLibrary'
  | 'unknownName'
  | 'unknownFunction'
  | 'unknownMethod'
  | 'nameTaken'
  | 'needsFunction'
  | 'argumentCount'
  | 'wrongType'
  | 'textPlus'
  | 'noValue'
  | 'constant'
  | 'notAssignable'
  | 'arraySize'
  | 'notArray'
  | 'outsideLoop'
  | 'serialBegin'
  // While running
  | 'outOfArray'
  | 'divideByZero'
  | 'noSuchPin'
  | 'tooDeep'

export interface Place {
  /** Character offsets in the code. */
  from: number
  to: number
}

export interface Problem extends Place {
  code: ProblemCode
  /** What it is about, like the unknown word. */
  name?: string
  /** What was probably meant, or what was expected. */
  hint?: string
}

export class SketchError extends Error {
  readonly problem: Problem

  constructor(code: ProblemCode, { from, to }: Place, name?: string, hint?: string) {
    super(`${code} ${name ?? ''} ${hint ?? ''}`)
    this.problem = { code, from, to, name, hint }
  }
}

/** The word that looks most like this one, for "did you mean". */
export function closest(word: string, words: Iterable<string>): string | undefined {
  let best: string | undefined
  let shortest = Math.min(3, Math.ceil(word.length / 2))
  for (const other of words) {
    const gap = distance(word.toLowerCase(), other.toLowerCase())
    if (gap < shortest) {
      best = other
      shortest = gap
    }
  }
  return best
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}
