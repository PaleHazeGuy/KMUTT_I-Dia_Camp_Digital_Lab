import type { Slide } from '@digital-lab/shared'

/** A slide while it is being edited, with one text for each field. */
export interface DraftSlide {
  /** Stays the same when the slide moves. */
  key: string
  title: string
  text: string
  /** One point per line. */
  points: string
  /** What the slide has now, or `data:` for a picture that is not saved yet. */
  picture: string
  video: string
  /** A step of a Canva design. Then the other fields are not used. */
  design: string
  step: number
}

export const newSlide = (slide: Slide = {}): DraftSlide => ({
  key: crypto.randomUUID(),
  title: slide.title ?? '',
  text: slide.text ?? '',
  points: slide.points?.join('\n') ?? '',
  picture: slide.picture ?? '',
  video: slide.video ?? '',
  design: slide.design ?? '',
  step: slide.step ?? 0,
})

/** Leaves out every field that is empty. */
export function toSlide({ title, text, points, picture, video, design, step }: DraftSlide): Slide {
  if (design) return { design, step }
  const lines = points.split('\n').flatMap((line) => line.trim() || [])
  return {
    ...(title.trim() && { title: title.trim() }),
    ...(text.trim() && { text: text.trim() }),
    ...(lines.length && { points: lines }),
    ...(picture && { picture }),
    ...(video.trim() && { video: video.trim() }),
  }
}

export function move<T>(list: T[], from: number, to: number) {
  const moved = [...list]
  moved.splice(to, 0, ...moved.splice(from, 1))
  return moved
}
