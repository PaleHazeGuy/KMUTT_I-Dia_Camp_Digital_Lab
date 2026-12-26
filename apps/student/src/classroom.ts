import { useSyncExternalStore } from 'react'

export const REASONS = ['circuit', 'code', 'technical', 'restroom', 'personal'] as const
export type Reason = (typeof REASONS)[number]

/** What the staff put on the students' screens. Slides and polls will come here too. */
export type Screen = 'waiting' | 'simulator'

export interface Classroom {
  /** null until the student joined. */
  name: string | null
  screen: Screen
  /** One call at a time. */
  call: { reason: Reason; coming: boolean } | null
}

const KEY = 'digital-lab-class'
const outside: Classroom = { name: null, screen: 'waiting', call: null }

export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** Saved, so a refresh does not throw the student out. */
export function readClassroom(saved: string | null): Classroom {
  try {
    const { name, screen, call } = JSON.parse(saved!) as Classroom
    if (typeof name !== 'string' || !cleanName(name)) return outside
    return {
      name: cleanName(name),
      screen: screen === 'simulator' ? screen : 'waiting',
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

/** What will come from the staff site. Until then only the Debug panel uses it. */
export const staff = {
  show: (screen: Screen) => change({ screen }),
  answerCall: () => classroom.call && change({ call: { ...classroom.call, coming: true } }),
  finishCall: () => change({ call: null }),
}
