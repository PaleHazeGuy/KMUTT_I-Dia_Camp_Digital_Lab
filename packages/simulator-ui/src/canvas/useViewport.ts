import type { Point } from '@digital-lab/parts'
import { useCallback, useEffect, useRef, useState } from 'react'

const MIN_ZOOM = 0.25
const MAX_ZOOM = 4
const START = { x: 240, y: 120, zoom: 1 }

const MARGIN = 28
// Space the floating toolbar and panels cover, so "home" centers in what's left
const COVERED = { top: 94, right: 268, bottom: MARGIN, left: 208 }

export interface Bounds {
  left: number
  top: number
  right: number
  bottom: number
}

export function useViewport() {
  const ref = useRef<SVGSVGElement>(null)
  const [view, setView] = useState(START)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const toWorld = (clientX: number, clientY: number): Point => {
    const { left, top } = ref.current!.getBoundingClientRect()
    return { x: (clientX - left - view.x) / view.zoom, y: (clientY - top - view.y) / view.zoom }
  }

  const middle = () => {
    const { left, top, width, height } = ref.current!.getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  }

  const zoomBy = useCallback((factor: number, clientX?: number, clientY?: number) => {
    cancelAnimationFrame(frame.current)
    const { left, top, width, height } = ref.current!.getBoundingClientRect()
    const x = clientX === undefined ? width / 2 : clientX - left
    const y = clientY === undefined ? height / 2 : clientY - top
    setView((old) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, old.zoom * factor))
      const ratio = zoom / old.zoom
      return { zoom, x: x - (x - old.x) * ratio, y: y - (y - old.y) * ratio }
    })
  }, [])

  const glideTo = (target: typeof START, instantly = false) => {
    cancelAnimationFrame(frame.current)
    if (instantly || matchMedia('(prefers-reduced-motion: reduce)').matches) return setView(target)
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / 300))
      const eased = 1 - (1 - progress) ** 3
      const between = (from: number, to: number) => from + (to - from) * eased
      setView({
        x: between(view.x, target.x),
        y: between(view.y, target.y),
        zoom: between(view.zoom, target.zoom),
      })
      if (progress < 1) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  /** Moves the camera so everything in the bounds is visible. `codeWidth` is 0 when the code is closed. */
  const showAll = (bounds: Bounds | null, listOpen: boolean, codeWidth: number, instantly = false) => {
    if (!bounds) return glideTo(START, instantly)
    const { width, height } = ref.current!.getBoundingClientRect()
    const left = listOpen ? COVERED.left : MARGIN
    const freeWidth = Math.max(100, width - left - (codeWidth ? codeWidth + MARGIN : COVERED.right))
    const freeHeight = Math.max(100, height - COVERED.top - COVERED.bottom)
    const fit = Math.min(freeWidth / (bounds.right - bounds.left), freeHeight / (bounds.bottom - bounds.top))
    const zoom = Math.max(MIN_ZOOM, Math.min(1, fit))
    const target = {
      zoom,
      x: left + freeWidth / 2 - ((bounds.left + bounds.right) / 2) * zoom,
      y: COVERED.top + freeHeight / 2 - ((bounds.top + bounds.bottom) / 2) * zoom,
    }
    glideTo(target, instantly)
  }

  return {
    ref,
    view,
    toWorld,
    isVisible: ({ x, y }: Point) => {
      const { width, height } = ref.current!.getBoundingClientRect()
      const [left, top] = [x * view.zoom + view.x, y * view.zoom + view.y]
      return left > 0 && left < width && top > 0 && top < height
    },
    worldCenter: () => toWorld(middle().x, middle().y),
    pan: (x: number, y: number) => {
      cancelAnimationFrame(frame.current)
      setView((old) => ({ ...old, x, y }))
    },
    showAll,
    zoomBy,
  }
}

export type Viewport = ReturnType<typeof useViewport>
