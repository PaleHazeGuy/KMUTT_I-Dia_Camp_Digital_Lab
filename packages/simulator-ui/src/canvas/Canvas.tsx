import { electricsOf, findPart, GRID, snap, type Point } from '@digital-lab/parts'
import {
  movePlug,
  samePin,
  solve,
  wireAt,
  type Circuit,
  type CircuitPart,
  type LooseEnd,
  type PinRef,
  type Wire,
  type WireColor,
  type WireEnd,
} from '@digital-lab/simulator'
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { useText } from '../i18n'
import { MalePlug, Plug } from '../wires/Plug'
import { findPin, pinsOf, placeEnd, wireExit, wireStart, type CanvasPin } from '../wires/plugs'
import type { Wiring } from '../wires/useWiring'
import { closestSegment, wirePath } from '../wires/wirePath'
import { WireStroke, WireView, type WirePiece } from '../wires/WireView'
import styles from './Canvas.module.css'
import { PartView } from './PartView'
import { PinTip } from './PinTip'
import type { Viewport } from './useViewport'

interface Props {
  circuit: Circuit
  selectedId: string | null
  selectedPiece: WirePiece | null
  viewport: Viewport
  wiring: Wiring
  wireColor: (from: PinRef, to?: PinRef) => WireColor
  onSelect: (id: string | null, piece?: WirePiece) => void
  onMove: (id: string, to: Point) => void
  onMovePlug: (wireId: string, end: 'from' | 'to', to: WireEnd) => void
  onBend: (wireId: string, corners: Point[]) => void
}

type Drag =
  | { kind: 'pan'; viewX: number; viewY: number }
  | { kind: 'part'; id: string; grab: Point; to: Point }
  | { kind: 'corner'; wireId: string; corners: Point[]; index: number }
  | { kind: 'plug'; wireId: string; end: 'from' | 'to'; plug: LooseEnd; to: WireEnd | null }
  | { kind: 'wire' }

type Preview =
  | { kind: 'part'; id: string; to: Point }
  | { kind: 'wire'; id: string; corners: Point[] }
  | { kind: 'plug'; id: string; end: 'from' | 'to'; to: WireEnd }

// How close to a pin a click counts, in screen pixels
const START_REACH = 11
const SNAP_REACH = 20
const DRAG_DISTANCE = 5

const snapCorner = ({ x, y }: Point): Point => ({ x: snap(x * 2) / 2, y: snap(y * 2) / 2 })

export function Canvas({ circuit, selectedId, selectedPiece, viewport, wiring, wireColor, ...on }: Props) {
  const text = useText()
  const { ref, view, toWorld, pan, zoomBy } = viewport
  const { draft } = wiring
  const drag = useRef<Drag | null>(null)
  const pressedAt = useRef<Point>({ x: 0, y: 0 })
  const dragged = useRef(false)
  const pressedCorner = useRef<{ wire: Wire; index: number } | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [pointer, setPointer] = useState<Point | null>(null)
  const [hovered, setHovered] = useState<PinRef | null>(null)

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

  // A plug that is being dragged is already out, so the circuit reacts right away
  const pulled = preview?.kind === 'plug' ? preview : null
  const shown = useMemo(
    () => (pulled ? movePlug(circuit, pulled.id, pulled.end, pulled.to) : circuit),
    [circuit, pulled],
  )
  const currents = useMemo(() => solve(shown, electricsOf), [shown])

  const parts = circuit.parts.map((part) =>
    preview?.kind === 'part' && preview.id === part.id ? { ...part, ...preview.to } : part,
  )

  const pins = pinsOf(parts)

  const nearestPin = (at: Point, reach: number, among = pins) => {
    let nearest: CanvasPin | null = null
    let shortest = Math.min(reach / view.zoom, GRID * 1.5)
    for (const pin of among) {
      const gap = Math.hypot(pin.x - at.x, pin.y - at.y)
      if (gap <= shortest) {
        nearest = pin
        shortest = gap
      }
    }
    return nearest
  }

  const press = (event: PointerEvent, next: Drag) => {
    ref.current!.setPointerCapture(event.pointerId)
    pressedAt.current = { x: event.clientX, y: event.clientY }
    dragged.current = false
    pressedCorner.current = null
    drag.current = next
  }

  // Runs before the parts and wires see the click, because pins win over what's under them
  const pressWiring = (event: PointerEvent) => {
    if (event.button !== 0) return
    const at = toWorld(event.clientX, event.clientY)
    const pin = nearestPin(at, draft ? SNAP_REACH : START_REACH)
    if (!pin && !draft) return
    const plugged = !draft && pin && wireAt(circuit, pin.ref)
    if (plugged) {
      pressPlug(event, plugged, samePin(plugged.from, pin.ref) ? 'from' : 'to')
      return
    }
    event.stopPropagation()
    press(event, { kind: 'wire' })
    setPointer(at)
    if (pin) wiring.choosePin(pin.ref)
    else wiring.addCorner(snapCorner(at))
  }

  const pressBackground = (event: PointerEvent) => {
    if (event.button === 2) return
    press(event, { kind: 'pan', viewX: view.x, viewY: view.y })
    on.onSelect(null)
  }

  const pressPart = (event: PointerEvent, part: CircuitPart) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const at = toWorld(event.clientX, event.clientY)
    const grab = { x: at.x - part.x, y: at.y - part.y }
    press(event, { kind: 'part', id: part.id, grab, to: { x: part.x, y: part.y } })
    on.onSelect(part.id)
  }

  /** Clicking a wire picks the stretch under the pointer. Dragging it adds a bend there. */
  const pressWire = (event: PointerEvent, wire: Wire, from: LooseEnd, to: LooseEnd) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const at = toWorld(event.clientX, event.clientY)
    const index = closestSegment([wireStart(from), ...wire.corners, wireStart(to)], at)
    press(event, { kind: 'corner', wireId: wire.id, corners: wire.corners.toSpliced(index, 0, at), index })
    on.onSelect(wire.id, { kind: 'segment', index })
  }

  const pressPlug = (event: PointerEvent, wire: Wire, end: 'from' | 'to') => {
    const plug = placeEnd(pins, wire[end])
    if (event.button !== 0 || !plug) return
    event.stopPropagation()
    press(event, { kind: 'plug', wireId: wire.id, end, plug, to: null })
    on.onSelect(wire.id)
  }

  const pressCorner = (event: PointerEvent, wire: Wire, index: number) => {
    if (event.button !== 0) return
    event.stopPropagation()
    press(event, { kind: 'corner', wireId: wire.id, corners: wire.corners, index })
    pressedCorner.current = { wire, index }
    on.onSelect(wire.id, { kind: 'corner', index })
  }

  // Listens on the canvas, because pressing a corner captures the pointer there
  const removeCorner = () => {
    if (!pressedCorner.current) return
    const { wire, index } = pressedCorner.current
    on.onBend(wire.id, wire.corners.toSpliced(index, 1))
    on.onSelect(wire.id)
    pressedCorner.current = null
  }

  const hover = (pin: PinRef | null) =>
    setHovered((old) => (old && pin && samePin(old, pin) ? old : pin))

  const move = (event: PointerEvent) => {
    const at = toWorld(event.clientX, event.clientY)
    if (draft) setPointer(at)

    const current = drag.current
    const canHover = !current || current.kind === 'wire'
    hover((canHover && nearestPin(at, draft ? SNAP_REACH : START_REACH)?.ref) || null)
    if (!current) return
    const moveX = event.clientX - pressedAt.current.x
    const moveY = event.clientY - pressedAt.current.y
    if (Math.hypot(moveX, moveY) > DRAG_DISTANCE) dragged.current = true

    if (current.kind === 'pan') pan(current.viewX + moveX, current.viewY + moveY)
    if (current.kind === 'part') {
      current.to = { x: snap(at.x - current.grab.x), y: snap(at.y - current.grab.y) }
      setPreview({ kind: 'part', id: current.id, to: current.to })
    }
    if (current.kind === 'corner' && dragged.current) {
      current.corners = current.corners.with(current.index, snapCorner(at))
      setPreview({ kind: 'wire', id: current.wireId, corners: current.corners })
    }
    if (current.kind === 'plug' && dragged.current) {
      const { wireId, end, plug } = current
      const tip = { x: plug.x + moveX / view.zoom, y: plug.y + moveY / view.zoom }
      const { x, y, out, contact } = { ...plug, ...snapCorner(tip) }
      const loose = { x, y, out, contact }
      const without = movePlug(circuit, wireId, end, loose)
      const free = pins.filter((pin) => !wireAt(without, pin.ref))
      // People aim with the tip or with the pointer
      const pin = nearestPin(tip, SNAP_REACH, free) ?? nearestPin(at, SNAP_REACH, free)
      current.to = pin?.ref ?? loose
      setPreview({ kind: 'plug', id: wireId, end, to: current.to })
      hover(pin?.ref ?? null)
    }
  }

  const release = (event: PointerEvent) => {
    const current = drag.current
    if (current?.kind === 'part') on.onMove(current.id, current.to)
    if (current?.kind === 'corner' && dragged.current) {
      on.onBend(current.wireId, current.corners)
      on.onSelect(current.wireId, { kind: 'corner', index: current.index })
    }
    if (current?.kind === 'plug' && current.to) on.onMovePlug(current.wireId, current.end, current.to)
    // Dragging from pin to pin works too
    if (current?.kind === 'wire' && draft && dragged.current) {
      const pin = nearestPin(toWorld(event.clientX, event.clientY), SNAP_REACH)
      if (pin && !samePin(pin.ref, draft.from)) wiring.choosePin(pin.ref)
    }
    stop()
  }

  const stop = () => {
    drag.current = null
    setPreview(null)
  }

  const cancelWiring = (event: MouseEvent) => {
    if (!draft) return
    event.preventDefault()
    wiring.cancel()
  }

  const start = draft && findPin(pins, draft.from)
  const free = draft ? pins.filter((pin) => !wireAt(circuit, pin.ref) && !samePin(pin.ref, draft.from)) : []
  const target = pointer && nearestPin(pointer, SNAP_REACH, free)
  const draftColor = draft ? wireColor(draft.from, target?.ref) : 'green'
  const looseEnd = pointer && snapCorner(pointer)

  const tipPin = hovered && findPin(pins, hovered)
  const tipPart = tipPin && parts.find((part) => part.id === tipPin.ref.partId)
  const tipDefinition = tipPart && findPart(tipPart.type)

  const canvas = (
    <svg
      ref={ref}
      className={draft || (hovered && !wireAt(shown, hovered)) ? `${styles.canvas} ${styles.wiring}` : styles.canvas}
      role="application"
      aria-label={text.canvas}
      onPointerDownCapture={pressWiring}
      onPointerDown={pressBackground}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={stop}
      onPointerLeave={() => hover(null)}
      onDoubleClick={removeCorner}
      onContextMenu={cancelWiring}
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
              part={part}
              definition={definition}
              current={currents[part.id] ?? 0}
              selected={part.id === selectedId}
              showPins={part.id === selectedId || !!draft || !!pulled}
              activePin={[target?.ref, hovered].find((pin) => pin?.partId === part.id)?.pin ?? null}
              onPointerDown={(event) => pressPart(event, part)}
              onFocus={() => !draft && on.onSelect(part.id)}
              onChoosePin={(pin) => wiring.choosePin({ partId: part.id, pin })}
              onFocusPin={(pin) => hover(pin ? { partId: part.id, pin } : null)}
            />
          )
        })}
        {shown.wires.map((wire) => {
          const from = placeEnd(pins, wire.from)
          const to = placeEnd(pins, wire.to)
          if (!from || !to) return null
          return (
            <WireView
              key={wire.id}
              id={wire.id}
              label={`${text.wire}, ${text.wireColors[wire.color]}`}
              from={from}
              to={to}
              corners={preview?.kind === 'wire' && preview.id === wire.id ? preview.corners : wire.corners}
              color={wire.color}
              selected={wire.id === selectedId}
              piece={wire.id === selectedId && wire.corners.length ? selectedPiece : null}
              onWireDown={(event) => pressWire(event, wire, from, to)}
              onPlugDown={(event, end) => pressPlug(event, wire, end)}
              onCornerDown={(event, index) => pressCorner(event, wire, index)}
              onFocus={() => !draft && wire.id !== selectedId && on.onSelect(wire.id)}
            />
          )
        })}
        {draft && start && (
          <g className={styles.draft}>
            <WireStroke
              path={wirePath([
                wireExit(start),
                wireStart(start),
                ...draft.corners,
                ...(target ? [wireStart(target), wireExit(target)] : looseEnd ? [looseEnd] : []),
              ])}
              color={draftColor}
            />
            <Plug pin={start} color={draftColor} />
            {target ? <Plug pin={target} color={draftColor} /> : looseEnd && <MalePlug at={looseEnd} color={draftColor} />}
          </g>
        )}
      </g>
    </svg>
  )

  return (
    <>
      {canvas}
      {tipPin && tipDefinition && (
        <PinTip
          key={`${tipPin.ref.partId} ${tipPin.id}`}
          pin={tipPin}
          definition={tipDefinition}
          taken={!!wireAt(circuit, tipPin.ref)}
          viewport={viewport}
        />
      )}
    </>
  )
}
