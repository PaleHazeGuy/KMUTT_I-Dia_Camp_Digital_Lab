import type { Change, Design, SavedNode } from './design'

const NEVER = new Set(['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base'])

/** Plays a design inside the empty document of an iframe. */
export function openPlayer(page: Document, { width, height, around, steps, css }: Design) {
  page.head.replaceChildren()
  page.body.replaceChildren()
  const style = page.createElement('style')
  style.textContent = `${css}\nhtml, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: none !important; }`
  page.head.append(style)

  const stage = page.createElement('div')
  stage.style.cssText = `position: fixed; top: 50%; left: 50%; width: ${width}px; height: ${height}px; overflow: hidden; transform-origin: 0 0;`
  page.body.append(stage)
  let inside = stage
  for (const box of around) {
    if (box.tag === 'html' || box.tag === 'body') {
      page.documentElement.classList.add(...box.class.split(/\s+/).filter(Boolean))
      continue
    }
    const div = page.createElement('div')
    div.className = box.class
    div.style.cssText = box.style
    inside.append(div)
    inside = div
  }

  let nodes = new Map<number, Node>()
  let frame = 0

  const setAttribute = (node: Element, name: string, value: string | null) => {
    if (value === null) node.removeAttribute(name)
    else if (name.startsWith('xlink:')) node.setAttributeNS('http://www.w3.org/1999/xlink', name, value)
    else if (!/^on/i.test(name)) node.setAttribute(name, value)
  }
  const build = (saved: SavedNode): Node => {
    if (!saved.t || NEVER.has(saved.t.toLowerCase())) {
      const text = page.createTextNode(saved.x ?? '')
      nodes.set(saved.i, text)
      return text
    }
    const node = saved.n ? page.createElementNS(saved.n, saved.t) : page.createElement(saved.t)
    for (const [name, value] of saved.a ?? []) setAttribute(node, name, value)
    node.append(...(saved.c ?? []).map(build))
    if (saved.t === 'video') {
      const video = node as HTMLVideoElement
      Object.assign(video, { muted: true, loop: true, playsInline: true })
      video.play().catch(() => {})
    }
    nodes.set(saved.i, node)
    return node
  }
  const apply = (change: Change) => {
    const node = nodes.get(change[2])
    if (!node) return
    if (change[1] === 'a') setAttribute(node as Element, change[3], change[4])
    else if (change[1] === 't') node.textContent = change[3]
    else {
      const children = change[3].flatMap((child) => (typeof child === 'number' ? (nodes.get(child) ?? []) : build(child)))
      const stay = new Set(children)
      for (const child of [...node.childNodes]) if (!stay.has(child)) node.removeChild(child)
      children.forEach((child, index) => {
        if (node.childNodes[index] !== child) node.insertBefore(child, node.childNodes[index] ?? null)
      })
    }
  }

  return {
    fit(boxWidth: number, boxHeight: number) {
      const scales = [boxWidth / width, boxHeight / height]
      const smallest = Math.min(...scales)
      const largest = Math.max(...scales)
      // Nearly the same shape: a bit bigger than the box, or the black behind the design shows as a thin line
      const scale = largest / smallest < 1.02 ? largest * 1.006 : smallest
      stage.style.transform = `scale(${scale}) translate(-50%, -50%)`
    },
    /** Without `animate` it goes right to the end. */
    show(step: number, animate: boolean) {
      cancelAnimationFrame(frame)
      const { start, events } = steps[Math.min(step, steps.length - 1)]!
      nodes = new Map()
      inside.replaceChildren(build(start))
      if (!animate) return events.forEach(apply)
      let done = 0
      let began = 0
      const play = (now: number) => {
        began ||= now
        while (done < events.length && events[done]![0] <= now - began) apply(events[done++]!)
        if (done < events.length) frame = requestAnimationFrame(play)
      }
      frame = requestAnimationFrame(play)
    },
    stop: () => cancelAnimationFrame(frame),
  }
}
