import { fileLoader, firebaseConfig, readCall, readClass, readLesson, uploadId, type Call, type ClassState, type Reason, type Screen, type Slide } from '@digital-lab/shared'
import { designLoader } from '@digital-lab/slides'
import { useSyncExternalStore } from 'react'
import type { Live } from './live'

export interface Classroom extends ClassState {
  /** null until the student joined. */
  name: string | null
  lesson: Slide[]
  /** One call at a time. */
  call: Call | null
  /** false while the staff can't be reached. */
  online: boolean
}

const KEY = 'digital-lab-class'
const outside: Classroom = { name: null, screen: 'waiting', slide: 0, lessonId: null, lesson: [], call: null, online: true }

export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** Saved, so a refresh does not throw the student out. */
export function readClassroom(saved: string | null): Classroom {
  try {
    const parsed = JSON.parse(saved!) as Classroom
    if (typeof parsed.name !== 'string' || !cleanName(parsed.name)) return outside
    return { ...outside, name: cleanName(parsed.name), ...readClass(parsed), lesson: readLesson(parsed.lesson), call: readCall(parsed.call) }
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

/** The connection to the staff. null in Debug and without a Firebase project, then everything stays in this browser. */
let live: Live | null = null

/** Files that are not uploaded are in public/lesson. */
export const loadFile = fileLoader(`${import.meta.env.BASE_URL}lesson/`, async (id) => {
  if (!live) throw new Error('Not connected')
  return live.picture(id)
})

const openDesign = designLoader(async (id) => {
  if (!live) throw new Error('Not connected')
  return live.design(id)
})
export const loadDesign = (file: string) => openDesign(uploadId(file) ?? '')

/** Follows the class from now on. Tries again until there is internet. */
export async function connect() {
  if (!firebaseConfig || live) return
  try {
    const { openLive } = await import('./live')
    live = await openLive(firebaseConfig, {
      onClass: (value) => change(readClass(value)),
      onLesson: (rows) => {
        const lesson = readLesson(rows)
        change({ lesson })
        // Big, so they are already here when the class gets to them
        if (live) preload(lesson)
      },
      onCall: (value) => change({ call: readCall(value) }),
      onOnline: (online) => change({ online }),
    })
    preload(classroom.lesson)
    if (classroom.name) live.join(classroom.name)
  } catch (error) {
    console.warn('Could not connect to the class', error)
    change({ online: false })
    setTimeout(connect, 5000)
  }
}

const preload = (lesson: Slide[]) => {
  for (const { design } of lesson) if (design) loadDesign(design).catch(() => {})
}

export const student = {
  join: (name: string) => {
    if (!cleanName(name)) return
    change({ name: cleanName(name), call: null })
    live?.join(cleanName(name))
  },
  leave: () => {
    change({ name: null, call: null })
    live?.leave()
  },
  callStaff: (reason: Reason) => {
    if (!classroom.name || classroom.call) return
    change({ call: { reason, coming: false } })
    live?.call(reason)
  },
  cancelCall: () => {
    change({ call: null })
    live?.cancelCall()
  },
}

/** What the staff do, for the Debug panel. Only changes this browser. */
export const staff = {
  show: (screen: Screen) => change({ screen }),
  goToSlide: (slide: number) => change({ slide }),
  answerCall: () => classroom.call && change({ call: { ...classroom.call, coming: true } }),
  finishCall: () => change({ call: null }),
}
