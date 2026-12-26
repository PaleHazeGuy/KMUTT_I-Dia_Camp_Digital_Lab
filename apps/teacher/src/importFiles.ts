import type { Slide } from '@digital-lab/shared'
import { openDesign } from '@digital-lab/slides'
import { addDesign } from './designs'
import { readLessonFile } from './lessonFile'
import { pictureScale, shrinkPicture, toPicture } from './picture'

/** For the file picker. Canva saves a design as PDF, or as PNG or JPG in a ZIP. */
export const IMPORTED = '.json,.pdf,.zip,image/*'

const PICTURE = /\.(png|jpe?g|webp|gif)$/i
// 2 before 10, the way Canva numbers its pages
const byName = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

/** Every student PC downloads it once. */
const LARGEST_DESIGN = 40_000_000

type Progress = (page: number, of: number) => void

async function readPdf(file: File, onProgress: Progress) {
  // Big, so only loaded for the people who need it
  const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  GlobalWorkerOptions.workerSrc = worker.default
  const task = getDocument({ data: await file.arrayBuffer() })
  try {
    const pdf = await task.promise
    const slides: Slide[] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      onProgress(number, pdf.numPages)
      const page = await pdf.getPage(number)
      const { width, height } = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: pictureScale(width, height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await page.render({ canvas, viewport }).promise
      slides.push({ picture: toPicture(canvas) })
      page.cleanup()
    }
    return slides
  } finally {
    task.destroy()
  }
}

async function readZip(file: File, onProgress: Progress) {
  const { unzip } = await import('fflate')
  const data = new Uint8Array(await file.arrayBuffer())
  const design = await openDesign(data)
  if (design) {
    if (data.length > LARGEST_DESIGN) throw new Error('The design is too big')
    const name = addDesign(data)
    return design.steps.map((_, step): Slide => ({ design: name, step }))
  }
  const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) =>
    // Macs put hidden copies in __MACOSX
    unzip(data, { filter: ({ name }) => PICTURE.test(name) && !name.startsWith('__MACOSX') }, (error, files) => (error ? reject(error) : resolve(files))),
  )
  const names = Object.keys(files).sort(byName)
  if (!names.length) throw new Error('There are no pictures in it')
  const slides: Slide[] = []
  for (const [index, name] of names.entries()) {
    onProgress(index + 1, names.length)
    slides.push({ picture: await shrinkPicture(new Blob([files[name] as Uint8Array<ArrayBuffer>])) })
  }
  return slides
}

/** Every page or picture becomes one slide. `failed` has the names of files that could not be read. */
export async function importFiles(files: File[], onProgress: Progress) {
  const slides: Slide[] = []
  const failed: string[] = []
  let name = ''
  for (const file of files.sort((a, b) => byName(a.name, b.name))) {
    try {
      if (/\.json$/i.test(file.name)) {
        const lesson = await readLessonFile(await file.text(), shrinkPicture)
        name ||= lesson.name
        slides.push(...lesson.slides)
      } else if (/\.pdf$/i.test(file.name)) slides.push(...(await readPdf(file, onProgress)))
      else if (/\.zip$/i.test(file.name)) slides.push(...(await readZip(file, onProgress)))
      else slides.push({ picture: await shrinkPicture(file) })
      name ||= file.name.replace(/\.\w+$/, '')
    } catch (error) {
      console.warn(`Could not read ${file.name}`, error)
      failed.push(file.name)
    }
  }
  return { name: name.slice(0, 80), slides, failed }
}
