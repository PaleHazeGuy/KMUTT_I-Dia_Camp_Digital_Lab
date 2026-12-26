import { Button, LanguageButton, LanguageProvider, Legend, Simulator, TextMenu, useBlockDevTools } from '@digital-lab/simulator-ui'
import { Activity, lazy, Suspense, useState } from 'react'
import styles from './App.module.css'
import { CallStaff } from './CallStaff'
import { connect, useClassroom } from './classroom'
import { JoinScreen } from './JoinScreen'
import { lesson } from './lesson'
import { SlideScreen } from './SlideScreen'
import { hasThai, useText } from './text'
import { WaitingScreen } from './WaitingScreen'

/** Plays the staff, so the class can be tried on one PC. Open the app with ?debug to get it. The camp build leaves it out. */
const canDebug = import.meta.env.DEV || import.meta.env.VITE_DEBUG === 'true'
const asked = [...new URLSearchParams(location.search).keys()].some((key) => key.toLowerCase() === 'debug')
const Debug = canDebug && asked ? lazy(() => import('./debug/Debug')) : null

// Debug stays on this PC, so trying things there never changes the real class
if (!Debug) connect()

export function App() {
  const { name, screen, slide, online } = useClassroom()
  const text = useText()
  const [debugOpen, setDebugOpen] = useState(false)
  useBlockDevTools(!Debug)
  const inSimulator = name !== null && screen === 'simulator'

  const lead = (
    <>
      {name !== null && <CallStaff />}
      {Debug && (
        <Button className={styles.debug} aria-expanded={debugOpen} onClick={() => setDebugOpen(!debugOpen)}>
          Debug
        </Button>
      )}
    </>
  )

  return (
    <LanguageProvider>
      {name !== null && (
        // Only hidden, so the circuit, undo and an upload are still there when the staff come back to it
        <Activity mode={inSimulator ? 'visible' : 'hidden'}>
          <Simulator key={name} owner={name} lead={inSimulator && lead} />
        </Activity>
      )}
      {!inSimulator && (
        <div className={styles.page}>
          <header className={styles.top}>
            <div className={styles.group}>{lead}</div>
            <div className={styles.group}>{hasThai && <LanguageButton />}</div>
          </header>
          {name === null ? <JoinScreen /> : screen === 'slides' && lesson.length ? <SlideScreen number={slide} /> : <WaitingScreen name={name} noSlides={screen === 'slides'} />}
        </div>
      )}
      {Debug && debugOpen && (
        <Suspense>
          <Debug />
        </Suspense>
      )}
      {!online && (
        <div className={styles.offline}>
          <Legend>{text.offline}</Legend>
        </div>
      )}
      <TextMenu />
    </LanguageProvider>
  )
}
