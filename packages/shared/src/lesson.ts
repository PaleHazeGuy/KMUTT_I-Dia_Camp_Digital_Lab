/** One row of the lesson in the Google Sheet. Everything can be left out. See docs/lessons.md */
export interface Slide {
  title?: string
  text?: string
  /** Shown as a list. */
  points?: string[]
  /** File names in the folder of the lesson, or a full https address. */
  picture?: string
  video?: string
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/** Each row is the JSON of one slide. A row with a mistake becomes an empty slide, so the numbers of the others stay right. */
export function readLesson(rows: string[]): Slide[] {
  return rows.map((row) => {
    try {
      const { title, text, points, picture, video } = JSON.parse(row) as Record<string, unknown>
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

/** The slides of the class, for students and staff. Empty until the rows come from the Google Sheet. To try slides now, put the JSON of each one in here. */
export const lesson = readLesson([])
