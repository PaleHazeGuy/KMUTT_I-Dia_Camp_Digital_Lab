import { Button, Legend } from '@digital-lab/simulator-ui'
import { useEffect, useState } from 'react'
import styles from './App.module.css'
import { Dashboard } from './Dashboard'
import { Lessons } from './Lessons'
import { text } from './text'
import { Top } from './Top'
import { useClass } from './useClass'

const TABS = ['class', 'lessons'] as const

export function Staff({ email }: { email: string }) {
  const room = useClass()
  const [tab, setTab] = useState<(typeof TABS)[number]>('class')

  const waiting = room.calls.filter(({ coming }) => !coming).length
  // Also seen when this tab is in the background
  useEffect(() => {
    document.title = waiting ? `(${waiting}) ${text.title}` : text.title
    return () => {
      document.title = text.title
    }
  }, [waiting])

  return (
    <>
      <Top email={email}>
        {TABS.map((name) => (
          <Button key={name} tone="plain" aria-current={tab === name ? 'page' : undefined} onClick={() => setTab(name)}>
            {text.tabs[name]}
            {name === 'class' && tab !== 'class' && waiting > 0 && (
              <span className={styles.count} title={text.calls}>
                {waiting}
              </span>
            )}
          </Button>
        ))}
      </Top>
      {/* Only hidden, so a lesson that is not saved yet is still there */}
      <div hidden={tab !== 'class'}>
        <Dashboard room={room} />
      </div>
      <div hidden={tab !== 'lessons'}>
        <Lessons room={room} />
      </div>
      {(room.failed || !room.online) && (
        <div className={styles.message}>
          <Legend>{room.online ? text.failed : text.offline}</Legend>
        </div>
      )}
    </>
  )
}
