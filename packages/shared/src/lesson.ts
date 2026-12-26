/** Everything can be left out. See docs/lessons.md */
export interface Slide {
  title?: string
  text?: string
  /** Shown as a list. */
  points?: string[]
  /** `upload:` and the id of a picture in the database, a file name in the folder of the lesson, or a full https address. */
  picture?: string
  video?: string
  /** `upload:` and the id of an animated Canva design in the database. The slide is one step of it, and has nothing else. */
  design?: string
  /** From 0. */
  step?: number
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/** Each row is one slide, as JSON. A row with a mistake becomes an empty slide, so the numbers of the others stay right. */
export function readLesson(rows: unknown): Slide[] {
  return Object.values(rows ?? {}).map((row) => {
    try {
      const { title, text, points, picture, video, design, step } = (typeof row === 'string' ? JSON.parse(row) : row) as Record<string, unknown>
      if (isText(design)) return { design, step: Number.isInteger(step) && (step as number) >= 0 ? (step as number) : 0 }
      const slide: Slide = {}
      if (isText(title)) slide.title = title
      if (isText(text)) slide.text = text
      if (Array.isArray(points) && points.some(isText)) slide.points = points.filter(isText)
      if (isText(picture)) slide.picture = picture.trim()
      if (isText(video)) slide.video = video.trim()
      return slide
    } catch {
      return {}
    }
  })
}

/** `folder` ends with a slash. */
export const lessonFile = (folder: string, file: string) => (/^https:\/\//i.test(file) ? file : folder + file.split('/').map(encodeURIComponent).join('/'))

const UPLOAD = 'upload:'
export const uploadName = (id: string) => UPLOAD + id
/** null when the picture is not in the database. */
export const uploadId = (file = '') => (file.startsWith(UPLOAD) ? file.slice(UPLOAD.length) : null)

/** Gives the address of a picture or video. Uploaded pictures are only fetched once. */
export function fileLoader(folder: string, getUpload: (id: string) => Promise<string>) {
  const uploads = new Map<string, Promise<string>>()
  return (file: string): Promise<string> => {
    // Picked in the editor, but not saved yet
    if (file.startsWith('data:image/')) return Promise.resolve(file)
    const id = uploadId(file)
    if (id === null) return Promise.resolve(lessonFile(folder, file))
    let upload = uploads.get(id)
    if (!upload) {
      upload = getUpload(id)
      uploads.set(id, upload)
      upload.catch(() => uploads.delete(id))
    }
    return upload
  }
}
