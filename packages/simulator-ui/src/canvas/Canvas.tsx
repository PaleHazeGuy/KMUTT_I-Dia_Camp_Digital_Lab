import { findPart, GRID, snap, type Point } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useText } from '../i18n'
import { DRAG_TYPE } from '../palette/Palette'
import styles from './Canvas.module.css'
import { PartView } from './PartView'
import type { Viewport } from './useViewport'

interface Props {
  parts: CircuitPart[]
  selectedId: string | null
  viewport: Viewport
  onSelect: (id: string | null) => void
  onMove: (id: string, to: Point) => void
  onDropPart: (type: string, at: Point) => void
}

type Drag =
  | { kind: 'pan'; startX: number; startY: number; viewX: number; viewY: number }
  | { kind: 'part'; id: string; grab: Point; to: Point }

export function Canvas({ parts, selectedId, viewport, onSelect, onMove, onDropPart }: Props) {
  const text = useText()
  const { ref, view, toWorld, pan, zoomBy } = viewport
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState<{ id: string; to: Point } | null>(null)

  // React's onWheel is passive, so it can't stop the page from zooming
  useEffect(() => {
    const svg = ref.current!
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomBy(Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [ref, zoomBy])

  const startPan = (event: PointerEvent) => {
    if (event.button === 2) return
    ref.current!.setPointerCapture(event.pointerId)
    drag.current = { kind: 'pan', startX: event.clientX, startY: event.clientY, viewX: view.x, viewY: view.y }
    onSelect(null)
  }

  const startMove = (event: PointerEvent, part: CircuitPart) => {
    if (event.button !== 0) return
    event.stopPropagation()
    ref.current!.setPointerCapture(event.pointerId)
    const at = toWorld(event.clientX, event.clientY)
    drag.current = {
      kind: 'part',
      id: part.id,
      grab: { x: at.x - part.x, y: at.y - part.y },
      to: { x: part.x, y: part.y },
    }
    onSelect(part.id)
  }

  const move = (event: PointerEvent) => {
    const current = drag.current
    if (!current) return
    if (current.kind === 'pan') {
      pan(current.viewX + event.clientX - current.startX, current.viewY + event.clientY - current.startY)
      return
    }
    const at = toWorld(event.clientX, event.clientY)
    current.to = { x: snap(at.x - current.grab.x), y: snap(at.y - current.grab.y) }
    setMoving({ id: current.id, to: current.to })
  }

  const finish = () => {
    const current = drag.current
    if (current?.kind === 'part') onMove(current.id, current.to)
    cancel()
  }

  const cancel = () => {
    drag.current = null
    setMoving(null)
  }

  return (
    <svg
      ref={ref}
      className={styles.canvas}
      role="application"
      aria-label={text.canvas}
      onPointerDown={startPan}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={cancel}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault()
      }}
      onDrop={(event) => {
        const type = event.dataTransfer.getData(DRAG_TYPE)
        if (!type) return
        event.preventDefault()
        onDropPart(type, toWorld(event.clientX, event.clientY))
      }}
    >
      <defs>
        <pattern
          id="canvas-grid"
          width={GRID}
          height={GRID}
          patternUnits="userSpaceOnUse"
          patternTransform={`translate(${view.x} ${view.y}) scale(${view.zoom}) translate(${-GRID / 2} ${-GRID / 2})`}
        >
          <circle className={styles.dot} cx={GRID / 2} cy={GRID / 2} r={1} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#canvas-grid)" />
      <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
        {parts.map((part) => {
          const definition = findPart(part.type)
          if (!definition) return null
          return (
            <PartView
              key={part.id}
              part={moving?.id === part.id ? { ...part, ...moving.to } : part}
              definition={definition}
              selected={part.id === selectedId}
              onPointerDown={(event) => startMove(event, part)}
              onFocus={() => onSelect(part.id)}
            />
          )
        })}
      </g>
    </svg>
  )
}
