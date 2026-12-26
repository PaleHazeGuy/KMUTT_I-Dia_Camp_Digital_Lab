import { Button } from '@digital-lab/simulator-ui'
import styles from './App.module.css'
import { student } from './classroom'
import { useText } from './text'

/** Also stands in for the slides while there are none. */
export function WaitingScreen({ name, noSlides }: { name: string; noSlides: boolean }) {
  const text = useText()
  return (
    <main className={styles.middle}>
      <h1>{noSlides ? text.noSlides : text.hello(name)}</h1>
      <p>{noSlides ? text.noSlidesHint : text.waitingHint}</p>
      {!noSlides && <Button onClick={student.leave}>{text.notYou}</Button>}
    </main>
  )
}
