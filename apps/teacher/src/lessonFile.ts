import { readLesson, uploadId, type Slide } from '@digital-lab/shared'
import { addDesign, fromBase64 } from './designs'

/** The database takes 5000 letters for each slide, without its picture. */
const LONGEST_SLIDE = 5000

/** One file with everything in it, pictures too, so it also works on another Firebase project. */
export async function writeLessonFile(name: string, slides: Slide[], load: (file: string) => Promise<string>, getDesign: (file: string) => Promise<string>) {
  const complete = await Promise.all(slides.map(async (slide) => (uploadId(slide.picture) === null ? slide : { ...slide, picture: await load(slide.picture!) })))
  const designs: Record<string, string> = {}
  for (const { design } of slides) if (design) designs[design] ??= await getDesign(design)
  return JSON.stringify({ name, slides: complete, designs }, null, 2)
}

/** `shrink` is for pictures that the database would not take as they are. Throws when it is not a lesson. */
export async function readLessonFile(content: string, shrink: (picture: Blob) => Promise<string>): Promise<{ name: string; slides: Slide[] }> {
  const file = JSON.parse(content) as { name?: unknown; slides?: unknown; designs?: Record<string, string> } | unknown[] | null
  const rows = Array.isArray(file) ? file : file?.slides
  if (!Array.isArray(rows)) throw new Error('There are no slides in it')
  const designs = new Map<string, string>()
  if (!Array.isArray(file)) for (const [name, zip] of Object.entries(file?.designs ?? {})) designs.set(name, addDesign(await fromBase64(zip)))
  const slides = await Promise.all(
    readLesson(rows).map(async (slide) => {
      if (slide.design) {
        const design = designs.get(slide.design)
        if (!design) throw new Error('A Canva design is not in the file')
        return { ...slide, design }
      }
      if (JSON.stringify({ ...slide, picture: '' }).length > LONGEST_SLIDE) throw new Error('A slide is too long')
      if (!slide.picture?.startsWith('data:') || (/^data:image\/(webp|jpeg);base64,/.test(slide.picture) && slide.picture.length < 1_400_000)) return slide
      return { ...slide, picture: await shrink(await (await fetch(slide.picture)).blob()) }
    }),
  )
  return { name: !Array.isArray(file) && typeof file?.name === 'string' ? file.name.trim() : '', slides }
}
