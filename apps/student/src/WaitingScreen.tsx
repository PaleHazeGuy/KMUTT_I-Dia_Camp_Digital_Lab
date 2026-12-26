import { Button } from '@digital-lab/simulator-ui'
import styles from './App.module.css'
import { student } from './classroom'
import { useText } from './text'

export function WaitingScreen({ name }: { name: string }) {
  const text = useText()
  return (
    <main className={styles.middle}>
      <h1>{text.hello(name)}</h1>
      <p>{text.waitingHint}</p>
      <Button onClick={student.leave}>{text.notYou}</Button>
    </main>
  )
}
