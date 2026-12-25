import type { Point } from '@digital-lab/parts'
import { samePin, wireAt, type PinRef } from '@digital-lab/simulator'
import { useState } from 'react'
import type { useCircuitEditor } from '../useCircuitEditor'

type Editor = Pick<ReturnType<typeof useCircuitEditor>, 'circuit' | 'connect' | 'isTaken' | 'select'>

/** The wire being drawn: starts at a pin, ends when another pin is chosen. */
export function useWiring({ circuit, connect, isTaken, select }: Editor) {
  const [draft, setDraft] = useState<{ from: PinRef; corners: Point[]; pinTaken?: boolean } | null>(null)

  return {
    draft,

    choosePin(pin: PinRef) {
      if (isTaken(pin)) {
        const wire = wireAt(circuit, pin)
        if (draft) setDraft({ ...draft, pinTaken: true })
        else if (wire) select(wire.id)
        return
      }
      if (!draft) {
        select(null)
        setDraft({ from: pin, corners: [] })
        return
      }
      if (!samePin(draft.from, pin)) connect(draft.from, pin, draft.corners)
      setDraft(null)
    },

    addCorner(corner: Point) {
      if (draft) setDraft({ from: draft.from, corners: [...draft.corners, corner] })
    },

    stepBack() {
      if (draft) setDraft(draft.corners.length ? { from: draft.from, corners: draft.corners.slice(0, -1) } : null)
    },

    cancel: () => setDraft(null),
  }
}

export type Wiring = ReturnType<typeof useWiring>
