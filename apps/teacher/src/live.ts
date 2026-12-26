import { firebaseConfig, readCall, readClass, type Call, type ClassState } from '@digital-lab/shared'
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { get, getDatabase, onValue, ref, remove, set, update, type DataSnapshot } from 'firebase/database'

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

export interface Account {
  email: string
  isStaff: boolean
}

interface Listeners {
  onClass: (state: ClassState) => void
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

export function watchClass({ onClass, onStudents, onCalls, onOnline, onClockOffset, onProblem }: Listeners) {
  const list = <T,>(snapshot: DataSnapshot, read: (id: string, value: Record<string, unknown>) => T | null) =>
    Object.entries((snapshot.val() ?? {}) as Record<string, Record<string, unknown>>).flatMap(([id, value]) => read(id, value) ?? [])
  const stops = [
    onValue(at('class'), (snapshot) => onClass(readClass(snapshot.val())), onProblem),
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
