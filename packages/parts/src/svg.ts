export interface Drawing {
  viewBox: string
  width: number
  height: number
  component: string
  body: string
  terminals: Record<string, { x: number; y: number }>
}

const cache = new Map<string, Drawing>()

const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]

export function readDrawing(svg: string): Drawing {
  const cached = cache.get(svg)
  if (cached) return cached

  const root = /<svg\b[^>]*>/.exec(svg)?.[0]
  const viewBox = root && attribute(root, 'viewBox')
  if (!root || !viewBox) throw new Error('Part SVG needs an <svg> tag with a viewBox')
  const [left, top, width, height] = viewBox.split(/[\s,]+/).map(Number)

  const terminals: Drawing['terminals'] = {}
  for (const [tag, shape] of svg.matchAll(/<(circle|rect)\b[^>]*>/g)) {
    const id = attribute(tag, 'data-terminal')
    if (!id) continue
    const number = (name: string) => Number(attribute(tag, name) ?? 0)
    const [x, y] =
      shape === 'circle'
        ? [number('cx'), number('cy')]
        : [number('x') + number('width') / 2, number('y') + number('height') / 2]
    terminals[id] = { x: x - left, y: y - top }
  }

  const drawing = {
    viewBox,
    width,
    height,
    component: attribute(root, 'data-component') ?? '',
    body: svg.slice(svg.indexOf(root) + root.length, svg.lastIndexOf('</svg>')),
    terminals,
  }
  cache.set(svg, drawing)
  return drawing
}
