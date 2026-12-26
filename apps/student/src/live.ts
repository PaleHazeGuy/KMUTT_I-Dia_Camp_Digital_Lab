import { readClass, type Reason } from '@digital-lab/shared'
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth'
import { get, getDatabase, onDisconnect, onValue, ref, remove, serverTimestamp, set, type Database } from 'firebase/database'

interface Listeners {
  onClass: (value: unknown) => void
  onLesson: (rows: unknown) => void
  onCall: (value: unknown) => void
  onOnline: (online: boolean) => void
}

export type Live = Awaited<ReturnType<typeof openLive>>

let started: { auth: Auth; database: Database } | null = null

function start(config: FirebaseOptions) {
  const app = initializeApp(config)
  return { auth: getAuth(app), database: getDatabase(app) }
}

const failed = (error: unknown) => console.warn('The class did not take that', error)

/** The only file that knows Firebase. Who can read and write what is in backend/database.rules.json */
export async function openLive(config: FirebaseOptions, { onClass, onLesson, onCall, onOnline }: Listeners) {
  const { auth, database } = (started ??= start(config))
  // Nobody sees this. It gives every browser its own id, and keeps it after a refresh
  const { user } = await signInAnonymously(auth)
  const me = ref(database, `students/${user.uid}`)
  const myCall = ref(database, `calls/${user.uid}`)
  let name: string | null = null

  const sayHello = async () => {
    if (!name) return
    // Firebase does this by itself when the PC is turned off or loses its internet
    await onDisconnect(me).set({ name, online: false, seen: serverTimestamp() })
    if (name) await set(me, { name, online: true, seen: serverTimestamp() })
  }

  let lessonId: string | null = null
  let leaveLesson = () => {}
  onValue(
    ref(database, 'class'),
    (snapshot) => {
      onClass(snapshot.val())
      const next = readClass(snapshot.val()).lessonId
      if (next && next === lessonId) return
      lessonId = next
      leaveLesson()
      leaveLesson = () => {}
      if (next) leaveLesson = onValue(ref(database, `lessons/${next}/slides`), (slides) => onLesson(slides.val()), failed)
      else onLesson(null)
    },
    failed,
  )
  onValue(myCall, (snapshot) => onCall(snapshot.val()), failed)
  onValue(ref(database, '.info/connected'), (snapshot) => {
    onOnline(snapshot.val() === true)
    if (snapshot.val()) sayHello().catch(failed)
  })

  return {
    async picture(id: string) {
      const value: unknown = (await get(ref(database, `pictures/${id}`))).val()
      if (typeof value !== 'string') throw new Error(`There is no picture ${id}`)
      return value
    },
    async design(id: string) {
      const parts: unknown = (await get(ref(database, `designs/${id}`))).val()
      if (!parts) throw new Error(`There is no design ${id}`)
      return Object.values(parts).join('')
    },
    join(next: string) {
      name = next
      sayHello().catch(failed)
    },
    leave() {
      name = null
      Promise.all([onDisconnect(me).cancel(), remove(me), remove(myCall)]).catch(failed)
    },
    call(reason: Reason) {
      set(myCall, { reason, coming: false, at: serverTimestamp() }).catch(failed)
    },
    cancelCall() {
      remove(myCall).catch(failed)
    },
  }
}
