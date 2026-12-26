import { fileLoader, firebaseConfig, readCall, readClass, readLesson, uploadId, uploadName, type Call, type ClassState, type Slide } from '@digital-lab/shared'
import { designLoader, openDesign, type Design } from '@digital-lab/slides'
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { get, getDatabase, onValue, push, ref, remove, set, update, type DataSnapshot } from 'firebase/database'
import { newDesign, toBase64 } from './designs'

export interface Student {
  id: string
  name: string
  online: boolean
}

export interface StudentCall extends Call {
  /** The id of the student. */
  id: string
  /** When the student called, in the time of the server. */
  at: number
}

export interface Lesson {
  id: string
  name: string
  /** Goes up with every save. The database refuses a save that did not start from the newest one. */
  version: number
  slides: Slide[]
}

export interface Account {
  email: string
  isStaff: boolean
}

interface Listeners {
  onClass: (state: ClassState) => void
  onLessons: (lessons: Lesson[]) => void
  onLessonsRefused: () => void
  onStudents: (students: Student[]) => void
  onCalls: (calls: StudentCall[]) => void
  onOnline: (online: boolean) => void
  /** How far the clock of this computer is off, in ms. */
  onClockOffset: (offset: number) => void
  onProblem: () => void
}

export const isSetUp = !!firebaseConfig

// The only file that knows Firebase. Who can read and write what is in backend/database.rules.json
const app = firebaseConfig && initializeApp(firebaseConfig)
const auth = app && getAuth(app)
const database = app && getDatabase(app)
const at = (path: string) => ref(database!, path)

/** null when nobody is signed in. */
export const watchAccount = (onAccount: (account: Account | null) => void) =>
  onAuthStateChanged(auth!, async (user) => {
    if (!user?.email) return onAccount(null)
    const { email } = user
    // Names in the database can't have dots
    const isStaff = await get(at(`staff/${email.toLowerCase().replaceAll('.', ',')}`)).then(
      (entry) => entry.val() === true,
      () => false,
    )
    if (auth!.currentUser === user) onAccount({ email, isStaff })
  })

export function signIn() {
  const google = new GoogleAuthProvider()
  // Shared computers can have more than one account
  google.setCustomParameters({ prompt: 'select_account' })
  return signInWithPopup(auth!, google)
}

export const leave = () => signOut(auth!)

export function watchClass({ onClass, onLessons, onLessonsRefused, onStudents, onCalls, onOnline, onClockOffset, onProblem }: Listeners) {
  const list = <T,>(snapshot: DataSnapshot, read: (id: string, value: Record<string, unknown>) => T | null) =>
    Object.entries((snapshot.val() ?? {}) as Record<string, Record<string, unknown>>).flatMap(([id, value]) => read(id, value) ?? [])
  const stops = [
    onValue(at('class'), (snapshot) => onClass(readClass(snapshot.val())), onProblem),
    onValue(
      at('lessons'),
      (snapshot) => onLessons(list(snapshot, (id, { name, version, slides }) => ({ id, name: String(name), version: Number(version), slides: readLesson(slides) }))),
      onLessonsRefused,
    ),
    onValue(at('students'), (snapshot) => onStudents(list(snapshot, (id, { name, online }) => ({ id, name: String(name), online: online === true }))), onProblem),
    onValue(
      at('calls'),
      (snapshot) =>
        onCalls(
          list(snapshot, (id, value) => {
            const call = readCall(value)
            return call && { ...call, id, at: Number(value.at) }
          }),
        ),
      onProblem,
    ),
    onValue(at('.info/connected'), (snapshot) => onOnline(snapshot.val() === true)),
    onValue(at('.info/serverTimeOffset'), (snapshot) => onClockOffset(Number(snapshot.val()) || 0)),
  ]
  return () => stops.forEach((stop) => stop())
}

export const changeClass = (change: Partial<ClassState>) => update(at('class'), change)
export const answerCall = (id: string) => set(at(`calls/${id}/coming`), true)
export const finishCall = (id: string) => remove(at(`calls/${id}`))
export const removeStudents = (ids: string[]) => update(at('/'), Object.fromEntries(ids.flatMap((id) => [[`students/${id}`, null], [`calls/${id}`, null]])))

export const loadFile = fileLoader('', async (id) => {
  const value: unknown = (await get(at(`pictures/${id}`))).val()
  if (typeof value !== 'string') throw new Error(`There is no picture ${id}`)
  return value
})

/** The zip of a design as base64. */
export async function getDesign(file: string) {
  const zip = newDesign(file)
  if (zip) return toBase64(zip)
  const parts: unknown = (await get(at(`designs/${uploadId(file)}`))).val()
  if (!parts) throw new Error(`There is no design ${file}`)
  return Object.values(parts).join('')
}

const openSaved = designLoader((id) => getDesign(uploadName(id)))
const opened = new Map<string, Promise<Design>>()

export function loadDesign(file: string) {
  const id = uploadId(file)
  if (id !== null) return openSaved(id)
  let design = opened.get(file)
  if (!design) {
    const zip = newDesign(file)
    design = zip ? openDesign(zip).then((design) => design ?? Promise.reject(new Error('Not a design'))) : Promise.reject(new Error('The design is gone'))
    opened.set(file, design)
  }
  return design
}

/** Smaller than what the database takes for one part. */
const PART = 900_000

async function uploadDesign(file: string) {
  const id = push(at('designs')).key!
  const zip = await getDesign(file)
  try {
    for (let part = 0; part * PART < zip.length; part++) await set(at(`designs/${id}/${part}`), zip.slice(part * PART, (part + 1) * PART))
  } catch (error) {
    remove(at(`designs/${id}`)).catch(() => {})
    throw error
  }
  return id
}

const designsOf = ({ slides }: Pick<Lesson, 'slides'>) => new Set(slides.flatMap(({ design }) => uploadId(design) ?? []))
const uploadsOf = ({ slides }: Pick<Lesson, 'slides'>) => new Set(slides.flatMap(({ picture }) => uploadId(picture) ?? []))

/** Puts `slides` in place of what is in the lesson `old`. New pictures go first, so students never get a slide without its picture. */
export async function saveLesson(old: Omit<Lesson, 'name'>, name: string, slides: Slide[]) {
  const before = uploadsOf(old)
  const kept = new Set<string>()
  const uploaded = new Map<string, string>()
  const designsBefore = designsOf(old)
  const designsKept = new Set<string>()
  const designsUploaded = new Map<string, string>()
  try {
    const rows: string[] = []
    for (const slide of slides) {
      let { picture, design } = slide
      if (design) {
        const id = uploadId(design)
        if (id && designsBefore.has(id)) designsKept.add(id)
        else {
          let newId = designsUploaded.get(design)
          if (!newId) {
            newId = await uploadDesign(design)
            designsUploaded.set(design, newId)
          }
          design = uploadName(newId)
        }
      }
      const id = uploadId(picture)
      if (id && before.has(id)) kept.add(id)
      else if (picture && (id || picture.startsWith('data:'))) {
        // With an id, someone else has deleted it from the lesson in the meantime
        const data = await loadFile(picture)
        let newId = uploaded.get(data)
        if (!newId) {
          newId = push(at('pictures')).key!
          uploaded.set(data, newId)
          await set(at(`pictures/${newId}`), data)
        }
        picture = uploadName(newId)
      }
      rows.push(JSON.stringify({ ...slide, picture, design }))
    }
    await update(at('/'), {
      [`lessons/${old.id}`]: { name, version: old.version + 1, slides: rows },
      ...Object.fromEntries([...before].filter((id) => !kept.has(id)).map((id) => [`pictures/${id}`, null])),
      ...Object.fromEntries([...designsBefore].filter((id) => !designsKept.has(id)).map((id) => [`designs/${id}`, null])),
    })
  } catch (error) {
    for (const id of uploaded.values()) remove(at(`pictures/${id}`)).catch(() => {})
    for (const id of designsUploaded.values()) remove(at(`designs/${id}`)).catch(() => {})
    throw error
  }
}

export async function createLesson(name: string, slides: Slide[]) {
  const id = push(at('lessons')).key!
  await saveLesson({ id, version: 0, slides: [] }, name, slides)
  return id
}

export const deleteLesson = (lesson: Lesson) =>
  update(at('/'), { [`lessons/${lesson.id}`]: null, ...Object.fromEntries([...uploadsOf(lesson)].map((id) => [`pictures/${id}`, null])), ...Object.fromEntries([...designsOf(lesson)].map((id) => [`designs/${id}`, null])) })
