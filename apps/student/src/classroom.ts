import { useSyncExternalStore } from 'react'

export const REASONS = ['circuit', 'code', 'technical', 'restroom', 'personal'] as const
export type Reason = (typeof REASONS)[number]

/** What the staff put on the students' screens. Polls will come here too. */
export const SCREENS = ['waiting', 'slides', 'simulator'] as const
export type Screen = (typeof SCREENS)[number]

export interface Classroom {
  /** null until the student joined. */
  name: string | null
  screen: Screen
  /** Which slide the class is on, from 0. Stays while another screen is shown. */
  slide: number
  /** One call at a time. */
  call: { reason: Reason; coming: boolean } | null
}

const KEY = 'digital-lab-class'
const outside: Classroom = { name: null, screen: 'waiting', slide: 0, call: null }

export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** Saved, so a refresh does not throw the student out. */
export function readClassroom(saved: string | null): Classroom {
  try {
    const { name, screen, slide, call } = JSON.parse(saved!) as Classroom
    if (typeof name !== 'string' || !cleanName(name)) return outside
    return {
      name: cleanName(name),
      screen: SCREENS.includes(screen) ? screen : 'waiting',
      slide: Number.isInteger(slide) && slide >= 0 ? slide : 0,
      call: call && REASONS.includes(call.reason) ? { reason: call.reason, coming: call.coming === true } : null,
    }
  } catch {
    return outside
  }
}

const load = () => {
  try {
    return readClassroom(localStorage.getItem(KEY))
  } catch {
    return outside
  }
}

let classroom = load()
const listeners = new Set<() => void>()

function change(next: Partial<Classroom>) {
  classroom = { ...classroom, ...next }
  try {
    localStorage.setItem(KEY, JSON.stringify(classroom))
  } catch {
    // The browser does not allow saving. The class still works until a refresh
  }
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useClassroom = () => useSyncExternalStore(subscribe, () => classroom)

/** Only in this browser for now. The backend will send these to the staff. */
export const student = {
  join: (name: string) => cleanName(name) && change({ ...outside, name: cleanName(name) }),
  leave: () => change(outside),
  callStaff: (reason: Reason) => classroom.name && !classroom.call && change({ call: { reason, coming: false } }),
  cancelCall: () => change({ call: null }),
}

/** What will come from the staff, through the Google Sheet. Until then only the Debug panel uses it. */
export const staff = {
  show: (screen: Screen) => change({ screen }),
  goToSlide: (slide: number) => change({ slide }),
  answerCall: () => classroom.call && change({ call: { ...classroom.call, coming: true } }),
  finishCall: () => change({ call: null }),
}
