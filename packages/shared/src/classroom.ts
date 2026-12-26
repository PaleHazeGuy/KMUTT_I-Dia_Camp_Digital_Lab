export const REASONS = ['circuit', 'code', 'technical', 'restroom', 'personal'] as const
export type Reason = (typeof REASONS)[number]

/** What the staff put on the students' screens. Polls will come here too. */
export const SCREENS = ['waiting', 'slides', 'simulator'] as const
export type Screen = (typeof SCREENS)[number]

export interface ClassState {
  screen: Screen
  /** Which slide the class is on, from 0. Stays while another screen is shown. */
  slide: number
  /** The lesson the class uses. */
  lessonId: string | null
}

export interface Call {
  reason: Reason
  coming: boolean
}

/** null when it is not a call we know. */
export function readCall(call: unknown): Call | null {
  const { reason, coming } = (call ?? {}) as Partial<Call>
  return reason && REASONS.includes(reason) ? { reason, coming: coming === true } : null
}

/** Anything strange becomes the waiting screen or the first slide. */
export function readClass(value: unknown): ClassState {
  const { screen, slide, lessonId } = (value ?? {}) as Partial<ClassState>
  return {
    screen: screen && SCREENS.includes(screen) ? screen : 'waiting',
    slide: Number.isInteger(slide) && slide! >= 0 ? slide! : 0,
    lessonId: typeof lessonId === 'string' && /^[\w-]+$/.test(lessonId) ? lessonId : null,
  }
}
