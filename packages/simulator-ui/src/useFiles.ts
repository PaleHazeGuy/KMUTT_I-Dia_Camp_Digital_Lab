import { duplicate, emptyCircuit, type Circuit } from '@digital-lab/simulator'
import { useEffect, useState } from 'react'
import type { Sketches } from './code/useSketches'
import { pickFile, saveFile } from './files'
import { useText } from './i18n'
import { packWork, parseWork, type Work } from './savedWork'
import type { useCircuitEditor } from './useCircuitEditor'

const NOTICE_TIME = 10_000

interface Notice {
  message: string
  /** Gone as soon as the circuit is a different one. */
  circuit: Circuit
  /** What was there before, when it can be brought back. */
  before?: Circuit
}

/** New, open and save. `onReplace` runs right before another circuit takes the place of this one. */
export function useFiles(editor: ReturnType<typeof useCircuitEditor>, sketches: Sketches, onReplace: () => void, onShow: (circuit: Circuit) => void) {
  const text = useText()
  const [name, setName] = useState(text.fileName)
  const [notice, setNotice] = useState<Notice | null>(null)
  const { circuit } = editor
  const isEmpty = !circuit.parts.length && !circuit.wires.length

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), NOTICE_TIME)
    return () => clearTimeout(timer)
  }, [notice])

  const replace = (work: Work, message: string) => {
    onReplace()
    // Ids of their own, so undo still finds the old code
    const { circuit: next, ids } = duplicate(work.circuit, { x: 0, y: 0 }, () => crypto.randomUUID())
    sketches.load(Object.fromEntries(Object.entries(work.codes).flatMap(([id, code]) => (ids[id] ? [[ids[id], code]] : []))))
    editor.replace(next)
    onShow(next)
    setNotice(isEmpty ? null : { message, circuit: next, before: circuit })
  }

  return {
    isEmpty,
    notice: notice?.circuit === circuit ? notice : null,
    startNew() {
      if (isEmpty) return
      setName(text.fileName)
      replace({ circuit: emptyCircuit, codes: {} }, text.startedNew)
    },
    open: () =>
      pickFile(async (file) => {
        const work = parseWork(await file.text().catch(() => null))
        if (!work) return setNotice({ message: text.badFile(file.name), circuit })
        setName(file.name)
        replace(work, text.opened(file.name))
      }),
    async save() {
      if (isEmpty) return
      try {
        const saved = await saveFile(name, packWork({ circuit, codes: sketches.codes }))
        if (!saved) return
        setName(saved)
        setNotice({ message: text.saved(saved), circuit })
      } catch {
        setNotice({ message: text.notSaved, circuit })
      }
    },
    undo() {
      editor.undo()
      if (notice?.before) onShow(notice.before)
      setNotice(null)
    },
  }
}
