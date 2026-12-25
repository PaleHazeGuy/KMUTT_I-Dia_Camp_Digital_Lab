import { findPart } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n'

/** So a mistake does not light up while you are still typing the line. */
const CHECK_DELAY = 600

/** The code of every board, by part id. It stays when a board is deleted, so undo brings it back. */
export function useSketches(saved: Record<string, string>) {
  const language = useLanguage()
  const [written, setWritten] = useState(saved)
  const [checked, setChecked] = useState(written)

  useEffect(() => {
    const timer = setTimeout(() => setChecked(written), CHECK_DELAY)
    return () => clearTimeout(timer)
  }, [written])

  const codeOf = (codes: typeof written, part: CircuitPart) => codes[part.id] ?? findPart(part.type)?.text[language].sketch ?? ''

  return {
    /** Only code that was changed. */
    codes: written,
    written: (part: CircuitPart) => codeOf(written, part),
    /** The code that is looked at for mistakes and that runs. A moment behind what is written. */
    checked: (part: CircuitPart) => codeOf(checked, part),
    write: (id: string, code: string) => setWritten((old) => ({ ...old, [id]: code })),
    /** Code of boards that were just opened from a file. */
    load(codes: Record<string, string>) {
      setWritten((old) => ({ ...old, ...codes }))
      setChecked((old) => ({ ...old, ...codes }))
    },
    checkNow: () => setChecked(written),
  }
}

export type Sketches = ReturnType<typeof useSketches>
