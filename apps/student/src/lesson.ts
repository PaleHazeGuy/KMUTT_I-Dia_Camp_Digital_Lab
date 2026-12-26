import { readLesson } from '@digital-lab/shared'

/** Where the pictures and videos are. */
export const FOLDER = `${import.meta.env.BASE_URL}lesson/`

/** Empty until the rows come from the Google Sheet. To try slides now, put the JSON of each one in here. */
export const lesson = readLesson([])
