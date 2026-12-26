export { readCall, readClass, REASONS, SCREENS, type Call, type ClassState, type Reason, type Screen } from './classroom'
export { firebaseConfig } from './firebaseConfig'
export { fileLoader, lessonFile, readLesson, uploadId, uploadName, type Slide } from './lesson'

export const LAB_NAME = 'I-DIA Camp Digital Lab'

/** To add a language, add it here and TypeScript will point at every text that is missing. */
export type Language = 'en' | 'th'
