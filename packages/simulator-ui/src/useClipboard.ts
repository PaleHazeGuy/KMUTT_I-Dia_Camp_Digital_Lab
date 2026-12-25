import { GRID, snap, type Point } from '@digital-lab/parts'
import { copyTogether, duplicate, type Circuit } from '@digital-lab/simulator'
import { useRef, useState } from 'react'
import type { Viewport } from './canvas/useViewport'
import type { Sketches } from './code/useSketches'
import type { useCircuitEditor } from './useCircuitEditor'
import { findPin, pinsOf } from './wires/plugs'

interface Copied {
  circuit: Circuit
  /** The code of copied boards, by their old id. */
  codes: Record<string, string>
}

/** Copy, cut and paste of parts and wires. Not the clipboard of the computer, so copied text stays there. */
export function useClipboard(editor: ReturnType<typeof useCircuitEditor>, sketches: Sketches, viewport: Viewport) {
  const [copied, setCopied] = useState<Copied | null>(null)
  /** Every paste goes a bit further, so they don't end up on top of each other. */
  const steps = useRef(0)

  const copy = () => {
    const pins = pinsOf(editor.circuit.parts)
    const circuit = copyTogether(editor.circuit, editor.selectedIds, (pin) => {
      const place = findPin(pins, pin)
      return place && { x: place.x, y: place.y, out: place.out, contact: place.contact }
    })
    const codes = Object.fromEntries(circuit.parts.flatMap(({ id }) => (id in sketches.codes ? [[id, sketches.codes[id]]] : [])))
    setCopied({ circuit, codes })
    steps.current = 1
  }

  return {
    canPaste: !!copied,
    copy,
    cut() {
      copy()
      // The original is gone, so the first one can go back to the same place
      steps.current = 0
      editor.removeAll(editor.selectedIds)
    },
    /** Next to the original, or with its middle at a point. */
    paste(at?: Point) {
      const box = copied && editor.boundsOf(copied.circuit)
      if (!box) return
      const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }
      const by = { x: 2 * GRID * steps.current, y: 2 * GRID * steps.current }
      const to = at ?? (viewport.isVisible({ x: middle.x + by.x, y: middle.y + by.y }) ? null : viewport.worldCenter())
      if (!at) steps.current++
      const { circuit, ids } = duplicate(copied.circuit, to ? { x: snap(to.x - middle.x), y: snap(to.y - middle.y) } : by, () => crypto.randomUUID())
      for (const [id, code] of Object.entries(copied.codes)) sketches.write(ids[id], code)
      editor.addAll(circuit)
    },
  }
}
