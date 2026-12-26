import { Button } from '@digital-lab/simulator-ui'
import { useId, useState } from 'react'
import styles from './App.module.css'
import { cleanName, student } from './classroom'
import { useText } from './text'

export function JoinScreen() {
  const text = useText()
  const id = useId()
  const [name, setName] = useState('')
  return (
    <main className={styles.middle}>
      <form
        className={styles.card}
        onSubmit={(event) => {
          event.preventDefault()
          student.join(name)
        }}
      >
        <h1>{text.joinTitle}</h1>
        <p>{text.joinHint}</p>
        <label htmlFor={id}>{text.name}</label>
        <input id={id} value={name} maxLength={40} autoComplete="off" spellCheck={false} autoFocus onChange={(event) => setName(event.target.value)} />
        <Button type="submit" tone="action" disabled={!cleanName(name)}>
          {text.join}
        </Button>
      </form>
    </main>
  )
}
