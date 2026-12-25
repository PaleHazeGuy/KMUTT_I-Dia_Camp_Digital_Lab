import { boundsOf, contactsOf, findPart, GRID, snap, type Point, type Settings } from '@digital-lab/parts'
import {
  isPlugged,
  movePlug,
  moveTogether,
  samePin,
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
import type { useSimulation } from '../useSimulation'
import type { Wiring } from '../wires/useWiring'
import { pullAlong, type WireTip } from '../wires/pull'
import { closestSegment, middleOf, wirePath } from '../wires/wirePath'
import { WireStroke, WireView, type WirePiece } from '../wires/WireView'
import { Boom } from './Boom'
import styles from './Canvas.module.css'
import { PartView } from './PartView'
import { PinTip } from './PinTip'
import { ShortMarker } from './ShortMarker'
import { StripFlow } from './StripFlow'
import type { Viewport } from './useViewport'

interface Props {
  circuit: Circuit
  /** A part being dragged out of the list. */
  spawned: CircuitPart | null
  simulation: ReturnType<typeof useSimulation>
  selectedIds: string[]
  selectedPiece: WirePiece | null
  /** Plugs that come out when the selection moves. */
  pulledTips: WireTip[]
  viewport: Viewport
  wiring: Wiring
  wireColor: (from: PinRef, to?: PinRef) => WireColor
  isTaken: (pin: PinRef) => boolean
  onPress: (part: CircuitPart) => void
  /** Holding a button or turning a knob. null when it is let go. */
  onTouch: (id: string, settings: Settings | null) => void
  onChangeSettings: (id: string, settings: Settings) => void
  onSelect: (id: string | null, piece?: WirePiece) => void
  onSelectMany: (ids: string[], pulled?: WireTip[]) => void
  onMove: (ids: string[], by: Point) => void
  onMovePlug: (wireId: string, end: 'from' | 'to', to: WireEnd) => void
  onBend: (wireId: string, corners: Point[]) => void
  /** Right-click, or the menu key. */
  onMenu: (at: Point) => void
}

type Drag =
  | { kind: 'pan'; viewX: number; viewY: number }
  | { kind: 'move'; ids: string[]; by: Point; onClick?: () => void }
  | { kind: 'box'; from: Point; ids: string[]; pulled: WireTip[] }
  | { kind: 'corner'; wireId: string; corners: Point[]; index: number }
  | { kind: 'plug'; wireId: string; end: 'from' | 'to'; plug: LooseEnd; to: WireEnd | null }
  | { kind: 'wire' }
  | { kind: 'hold'; partId: string }
  | { kind: 'turn'; partId: string; setting: string; sweep: number; center: Point; angle: number; value: number }

type Preview =
  | { kind: 'move'; ids: string[]; by: Point }
  | { kind: 'box'; from: Point; to: Point; ids: string[] }
  | { kind: 'wire'; id: string; corners: Point[] }
  | { kind: 'plug'; id: string; end: 'from' | 'to'; to: WireEnd }

// How close to a pin a click counts, in screen pixels
const START_REACH = 11
const SNAP_REACH = 20
const DRAG_DISTANCE = 5
/** How close to the selection box the other plug of a wire comes along too, in canvas units. */
const BOX_REACH = GRID * 2.5

/** Degrees clockwise around a point. */
const angleAround = (center: Point, { clientX, clientY }: PointerEvent) => (Math.atan2(clientY - center.y, clientX - center.x) * 180) / Math.PI

/** Shift, Ctrl or Command adds to the selection. */
const isAdding = (event: PointerEvent) => event.shiftKey || event.ctrlKey || event.metaKey

const snapCorner = ({ x, y }: Point): Point => ({ x: snap(x * 2) / 2, y: snap(y * 2) / 2 })

export function Canvas({ circuit, spawned, simulation, selectedIds, selectedPiece, pulledTips, viewport, wiring, wireColor, isTaken, ...on }: Props) {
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

  // The circuit follows the drag, so an LED goes out as soon as its plug is pulled
  const pulled = preview?.kind === 'plug' ? preview : null
  const shown = useMemo(() => {
    if (preview?.kind === 'plug') return movePlug(circuit, preview.id, preview.end, preview.to)
    if (preview?.kind === 'move') return pullAlong(circuit, preview.ids, pulledTips, (old, ids) => moveTogether(old, ids, preview.by))
    return circuit
  }, [circuit, preview, pulledTips])
  const { running, simulate, findShort, burnt, shaking, boards } = simulation
  const currents = useMemo(() => simulate(shown), [simulate, shown])
  const short = useMemo(() => findShort(shown), [findShort, shown])

  // Boards go under the parts that are plugged into them
  const hasHoles = (part: CircuitPart) => findPart(part.type)?.contact === 'female'
  const parts = [...shown.parts].sort((a, b) => Number(hasHoles(b)) - Number(hasHoles(a)))
  const pins = pinsOf(parts)

  const highlighted = preview?.kind === 'box' ? preview.ids : selectedIds
  const onlyId = highlighted.length === 1 ? highlighted[0] : null

  const nearestPin = (at: Point, reach: number, among = pins) => {
    let nearest: CanvasPin | null = null
    let shortest = Infinity
    for (const pin of among) {
      const gap = Math.hypot(pin.x - at.x, pin.y - at.y)
      const limit = Math.min(reach / view.zoom, pin.contact === 'female' ? GRID / 2 : GRID * 1.5)
      if (gap <= Math.min(shortest, limit)) {
        nearest = pin
        shortest = gap
      }
    }
    return nearest
  }

  /** On a button or knob that works right now. */
  const touches = ({ target }: { target: EventTarget }) => (running ? (target as Element).closest('[data-touch]') : null)

  /** The pin to start a wire from. A hole under a part or a wire can't be reached. */
  const pinUnder = (event: PointerEvent) => {
    if (touches(event)) return null
    const pin = nearestPin(toWorld(event.clientX, event.clientY), START_REACH)
    if (pin?.contact !== 'female') return pin
    const top = (event.target as Element).closest('[data-part], [data-wire]')
    return top?.getAttribute('data-part') === pin.ref.partId || wireAt(circuit, pin.ref) ? pin : null
  }

  const press = (event: PointerEvent, next: Drag) => {
    ref.current!.setPointerCapture(event.pointerId)
    pressedAt.current = { x: event.clientX, y: event.clientY }
    dragged.current = false
    pressedCorner.current = null
    drag.current = next
  }

  /** Handles a press on something that is, or is about to be, one of several selected things. */
  const pressGroup = (event: PointerEvent, id: string) => {
    const inside = selectedIds.includes(id)
    const adding = isAdding(event)
    if (!adding && !(inside && selectedIds.length > 1)) return false
    event.stopPropagation()
    const ids = inside ? selectedIds : [...selectedIds, id]
    let onClick: (() => void) | undefined
    if (!adding) onClick = () => on.onSelect(id)
    else if (inside) onClick = () => on.onSelectMany(ids.filter((other) => other !== id))
    press(event, { kind: 'move', ids, by: { x: 0, y: 0 }, onClick })
    on.onSelectMany(ids)
    return true
  }

  const thingsInside = (a: Point, b: Point) => {
    const [left, right] = [Math.min(a.x, b.x), Math.max(a.x, b.x)]
    const [top, bottom] = [Math.min(a.y, b.y), Math.max(a.y, b.y)]
    const touched = parts.filter((part) => {
      const definition = findPart(part.type)
      if (!definition) return false
      const box = boundsOf(definition, part.settings, part)
      return box.left < right && box.right > left && box.top < bottom && box.bottom > top
    })
    // Wires run all over the place, so only their plugs count
    const tipsWithin = (wire: Wire, reach: number) =>
      (['from', 'to'] as const).flatMap((end) => {
        const tip = placeEnd(pins, wire[end])
        if (!tip) return []
        const back = wireExit(tip)
        const isNear =
          Math.min(tip.x, back.x) < right + reach &&
          Math.max(tip.x, back.x) > left - reach &&
          Math.min(tip.y, back.y) < bottom + reach &&
          Math.max(tip.y, back.y) > top - reach
        return isNear ? { wireId: wire.id, end } : []
      })
    const grabbed = circuit.wires.filter((wire) => tipsWithin(wire, 0).length)
    return { ids: [...touched, ...grabbed].map(({ id }) => id), pulled: grabbed.flatMap((wire) => tipsWithin(wire, BOX_REACH)) }
  }

  // Runs before the parts and wires see the click, because pins win over what's under them
  const pressWiring = (event: PointerEvent) => {
    if (event.button !== 0 || (!draft && isAdding(event))) return
    const at = toWorld(event.clientX, event.clientY)
    const pin = draft ? nearestPin(at, SNAP_REACH) : pinUnder(event)
    if (!pin && !draft) return
    const plugged = !draft && pin && wireAt(circuit, pin.ref)
    if (plugged) {
      pressPlug(event, plugged, samePin(plugged.from, pin.ref) ? 'from' : 'to')
      return
    }
    // A leg in a breadboard has no room for a wire, so this grabs the part
    if (!draft && pin && isTaken(pin.ref)) return
    event.stopPropagation()
    press(event, { kind: 'wire' })
    setPointer(at)
    if (pin) wiring.choosePin(pin.ref)
    else wiring.addCorner(snapCorner(at))
  }

  const pressBackground = (event: PointerEvent) => {
    if (event.button === 2) return
    if (event.button === 0 && isAdding(event)) {
      press(event, { kind: 'box', from: toWorld(event.clientX, event.clientY), ids: selectedIds, pulled: [] })
      return
    }
    press(event, { kind: 'pan', viewX: view.x, viewY: view.y })
    on.onSelect(null)
  }

  const pressPart = (event: PointerEvent, part: CircuitPart) => {
    if (event.button !== 0 || pressGroup(event, part.id)) return
    event.stopPropagation()
    const touched = touches(event)
    const { hold, knob } = findPart(part.type)!
    if (touched && hold) {
      press(event, { kind: 'hold', partId: part.id })
      on.onTouch(part.id, hold)
      return
    }
    if (touched && knob) {
      const { left, top, width, height } = touched.getBoundingClientRect()
      const center = { x: left + width / 2, y: top + height / 2 }
      press(event, { kind: 'turn', partId: part.id, ...knob, center, angle: angleAround(center, event), value: Number(part.settings[knob.setting]) })
      on.onSelect(part.id)
      return
    }
    press(event, { kind: 'move', ids: [part.id], by: { x: 0, y: 0 }, onClick: () => running && on.onPress(part) })
    on.onSelect(part.id)
  }

  /** Clicking a wire picks the stretch under the pointer. Dragging it adds a bend there. */
  const pressWire = (event: PointerEvent, wire: Wire, from: LooseEnd, to: LooseEnd) => {
    if (event.button !== 0 || pressGroup(event, wire.id)) return
    event.stopPropagation()
    const at = toWorld(event.clientX, event.clientY)
    const index = closestSegment([wireStart(from), ...wire.corners, wireStart(to)], at)
    press(event, { kind: 'corner', wireId: wire.id, corners: wire.corners.toSpliced(index, 0, at), index })
    on.onSelect(wire.id, { kind: 'segment', index })
  }

  const pressPlug = (event: PointerEvent, wire: Wire, end: 'from' | 'to') => {
    const plug = placeEnd(pins, wire[end])
    if (event.button !== 0 || !plug || pressGroup(event, wire.id)) return
    event.stopPropagation()
    press(event, { kind: 'plug', wireId: wire.id, end, plug, to: null })
    on.onSelect(wire.id)
  }

  const pressCorner = (event: PointerEvent, wire: Wire, index: number) => {
    if (event.button !== 0 || pressGroup(event, wire.id)) return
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
    hover((canHover && (draft ? nearestPin(at, SNAP_REACH) : pinUnder(event))?.ref) || null)
    if (!current) return
    const moveX = event.clientX - pressedAt.current.x
    const moveY = event.clientY - pressedAt.current.y
    if (Math.hypot(moveX, moveY) > DRAG_DISTANCE) dragged.current = true

    if (current.kind === 'turn') {
      const angle = angleAround(current.center, event)
      // The short way around, also past the point where the angle starts over
      const by = ((angle - current.angle + 540) % 360) - 180
      current.angle = angle
      current.value = Math.min(100, Math.max(0, current.value + (by / current.sweep) * 100))
      on.onTouch(current.partId, { [current.setting]: String(Math.round(current.value)) })
    }
    if (current.kind === 'pan') pan(current.viewX + moveX, current.viewY + moveY)
    if (current.kind === 'move' && dragged.current) {
      current.by = { x: snap(moveX / view.zoom), y: snap(moveY / view.zoom) }
      setPreview({ kind: 'move', ids: current.ids, by: current.by })
    }
    if (current.kind === 'box' && dragged.current) {
      const inside = thingsInside(current.from, at)
      const ids = [...new Set([...selectedIds, ...inside.ids])]
      Object.assign(current, { ids, pulled: inside.pulled })
      setPreview({ kind: 'box', from: current.from, to: at, ids })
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
      const home = circuit.wires.find(({ id }) => id === wireId)?.[end]
      const free = pins.filter((pin) => !isTaken(pin.ref) || (home && samePin(pin.ref, home)))
      // People aim with the tip or with the pointer
      const pin = nearestPin(tip, SNAP_REACH, free) ?? nearestPin(at, SNAP_REACH, free)
      current.to = pin?.ref ?? loose
      setPreview({ kind: 'plug', id: wireId, end, to: current.to })
      hover(pin?.ref ?? null)
    }
  }

  const release = (event: PointerEvent) => {
    const current = drag.current
    if (current?.kind === 'move') {
      if (dragged.current) on.onMove(current.ids, current.by)
      else current.onClick?.()
    }
    if (current?.kind === 'turn') on.onChangeSettings(current.partId, { [current.setting]: String(Math.round(current.value)) })
    if (current?.kind === 'box' && dragged.current) on.onSelectMany(current.ids, current.pulled)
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
    if (drag.current?.kind === 'hold' || drag.current?.kind === 'turn') on.onTouch(drag.current.partId, null)
    drag.current = null
    setPreview(null)
  }

  const openMenu = (event: MouseEvent) => {
    event.preventDefault()
    if (draft) {
      wiring.cancel()
      return
    }
    if (drag.current || spawned) return
    const item = (event.target as Element).closest('[data-part], [data-wire]')
    const id = item && (item.getAttribute('data-part') ?? item.getAttribute('data-wire'))
    // The menu is for everything that is selected, if you click on a part of that
    if (!id || !selectedIds.includes(id)) on.onSelect(id)
    hover(null)
    on.onMenu({ x: event.clientX, y: event.clientY })
  }

  const start = draft && findPin(pins, draft.from)
  const free = draft ? pins.filter((pin) => !isTaken(pin.ref) && !samePin(pin.ref, draft.from)) : []
  const target = pointer && nearestPin(pointer, SNAP_REACH, free)
  const draftColor = draft ? wireColor(draft.from, target?.ref) : 'green'
  const looseEnd = pointer && snapCorner(pointer)

  const placeShort = () => {
    if (!short) return null
    if (!('wireId' in short)) {
      const ends = [short.from, short.to].flatMap((pin) => findPin(pins, { partId: short.partId, pin }) ?? [])
      return ends.length === 2 ? middleOf(ends) : null
    }
    const wire = shown.wires.find(({ id }) => id === short.wireId)
    const [from, to] = [wire && placeEnd(pins, wire.from), wire && placeEnd(pins, wire.to)]
    if (!wire || !from || !to) return null
    const corners = preview?.kind === 'wire' && preview.id === wire.id ? preview.corners : wire.corners
    return middleOf([wireExit(from), wireStart(from), ...corners, wireStart(to), wireExit(to)])
  }
  const shortAt = placeShort()

  // Show which holes the legs would go into
  const carried = spawned ? [spawned.id] : preview?.kind === 'move' ? preview.ids : []
  const landing = carried.length
    ? contactsOf(spawned ? [...parts, spawned] : parts).flatMap(([leg, hole]) =>
        carried.includes(leg.partId) ? (findPin(pins, hole) ?? []) : [],
      )
    : []

  const tipPin = hovered && findPin(pins, hovered)
  const tipPart = tipPin && parts.find((part) => part.id === tipPin.ref.partId)
  const tipDefinition = tipPart && findPart(tipPart.type)

  const isShaking = (end: WireEnd) => isPlugged(end) && shaking.includes(end.partId)

  const drawPart = (part: CircuitPart) => {
    const definition = findPart(part.type)
    if (!definition) return null
    return (
      <PartView
        key={part.id}
        part={part}
        definition={definition}
        burnt={burnt.includes(part.id)}
        shaking={shaking.includes(part.id)}
        current={currents.parts[part.id] ?? 0}
        into={currents.into[part.id]}
        pins={boards[part.id]?.pins}
        selected={highlighted.includes(part.id)}
        pressable={running && !!(definition.press || definition.hold)}
        showPins={part.id === onlyId || !!draft || !!pulled}
        activePin={[target?.ref, hovered].find((pin) => pin?.partId === part.id)?.pin ?? null}
        onPointerDown={(event) => pressPart(event, part)}
        onFocus={() => !draft && !drag.current && !selectedIds.includes(part.id) && on.onSelect(part.id)}
        onPress={() => (definition.hold ? on.onTouch(part.id, definition.hold) : on.onPress(part))}
        onLetGo={definition.hold && (() => !drag.current && on.onTouch(part.id, null))}
        onChoosePin={(pin) => wiring.choosePin({ partId: part.id, pin })}
        onFocusPin={(pin) => hover(pin ? { partId: part.id, pin } : null)}
      />
    )
  }

  const canvas = (
    <svg
      ref={ref}
      className={`${styles.canvas} ${draft || (hovered && !isTaken(hovered)) ? styles.wiring : ''} ${running ? styles.running : ''}`}
      role="application"
      aria-label={text.canvas}
      onPointerDownCapture={pressWiring}
      onPointerDown={pressBackground}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={stop}
      onPointerLeave={() => hover(null)}
      onDoubleClick={removeCorner}
      onContextMenu={openMenu}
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
        {parts.filter(hasHoles).map(drawPart)}
        <StripFlow strips={currents.strips} pins={pins} />
        {parts.filter((part) => !hasHoles(part)).map(drawPart)}
        {landing.map(({ x, y }) => (
          <circle key={`${x} ${y}`} className={styles.landing} cx={x} cy={y} r={7} data-landing />
        ))}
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
              current={currents.wires[wire.id] ?? 0}
              selected={highlighted.includes(wire.id)}
              shaking={{ from: isShaking(wire.from), to: isShaking(wire.to) }}
              editable={wire.id === onlyId}
              piece={wire.id === onlyId && wire.corners.length ? selectedPiece : null}
              onWireDown={(event) => pressWire(event, wire, from, to)}
              onPlugDown={(event, end) => pressPlug(event, wire, end)}
              onCornerDown={(event, index) => pressCorner(event, wire, index)}
              onFocus={() => !draft && !drag.current && !selectedIds.includes(wire.id) && on.onSelect(wire.id)}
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
        {parts.map((part) => {
          const definition = findPart(part.type)
          if (definition?.limit?.then !== 'shorts' || !burnt.includes(part.id)) return null
          const { left, top, right, bottom } = boundsOf(definition, part.settings, part)
          const size = Math.min(right - left, bottom - top) * 1.1
          return <Boom key={part.id} at={{ x: (left + right) / 2, y: (top + bottom) / 2 }} size={size} />
        })}
        {shortAt && <ShortMarker at={shortAt} zoom={view.zoom} />}
        {preview?.kind === 'box' && (
          <rect
            className={styles.box}
            x={Math.min(preview.from.x, preview.to.x)}
            y={Math.min(preview.from.y, preview.to.y)}
            width={Math.abs(preview.to.x - preview.from.x)}
            height={Math.abs(preview.to.y - preview.from.y)}
            data-box
          />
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
          taken={wireAt(circuit, tipPin.ref) ? 'wire' : isTaken(tipPin.ref) ? 'part' : undefined}
          viewport={viewport}
        />
      )}
    </>
  )
}
