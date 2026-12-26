import { initializeApp } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { getDatabase, onDisconnect, onValue, ref, remove, serverTimestamp, set } from 'firebase/database'
import type { Reason } from './classroom'

interface Listeners {
  onClass: (value: unknown) => void
  onCall: (value: unknown) => void
  onOnline: (online: boolean) => void
}

export type Live = Awaited<ReturnType<typeof openLive>>

let started: ReturnType<typeof start> | null = null

function start() {
  const env = import.meta.env
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  })
  return { auth: getAuth(app), database: getDatabase(app) }
}

const failed = (error: unknown) => console.warn('The class did not take that', error)

/** The only file that knows Firebase. Who can read and write what is in backend/database.rules.json */
export async function openLive({ onClass, onCall, onOnline }: Listeners) {
  const { auth, database } = (started ??= start())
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

  onValue(ref(database, 'class'), (snapshot) => onClass(snapshot.val()), failed)
  onValue(myCall, (snapshot) => onCall(snapshot.val()), failed)
  onValue(ref(database, '.info/connected'), (snapshot) => {
    onOnline(snapshot.val() === true)
    if (snapshot.val()) sayHello().catch(failed)
  })

  return {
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
