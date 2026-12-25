import type { Point } from '@digital-lab/parts'

const BEND = 12

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

const toward = (from: Point, to: Point, length: number): Point => {
  const ratio = length / (distance(from, to) || 1)
  return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio }
}

/** SVG path through the points, with rounded corners. */
export function wirePath(points: Point[]) {
  const [start, ...rest] = points
  const end = rest.pop() ?? start
  const bends = rest.map((corner, index) => {
    const before = points[index]
    const after = points[index + 2]
    const radius = Math.min(BEND, distance(before, corner) / 2, distance(corner, after) / 2)
    const a = toward(corner, before, radius)
    const b = toward(corner, after, radius)
    return `L${a.x} ${a.y}Q${corner.x} ${corner.y} ${b.x} ${b.y}`
  })
  return `M${start.x} ${start.y}${bends.join('')}L${end.x} ${end.y}`
}

/** Which stretch of the wire is closest: 0 is between the first two points. */
export function closestSegment(points: Point[], at: Point) {
  let best = 0
  let shortest = Infinity
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]]
    const length = distance(a, b) ** 2 || 1
    const along = Math.min(1, Math.max(0, ((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / length))
    const gap = distance(at, { x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along })
    if (gap < shortest) {
      shortest = gap
      best = i
    }
  }
  return best
}

/** The point halfway along a line with corners. */
export function middleOf(points: Point[]): Point {
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y))
  let left = lengths.reduce((sum, length) => sum + length, 0) / 2
  const index = lengths.findIndex((length) => (left -= length) <= 0)
  if (index < 0) return points[0]
  const [a, b] = [points[index], points[index + 1]]
  const part = lengths[index] ? (left + lengths[index]) / lengths[index] : 0
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }
}
