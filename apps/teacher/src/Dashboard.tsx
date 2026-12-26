import { SCREENS, type Screen } from '@digital-lab/shared'
import { Button, Panel, SegmentedControl } from '@digital-lab/simulator-ui'
import { SlideView } from '@digital-lab/slides'
import { useEffect, useState } from 'react'
import styles from './Dashboard.module.css'
import { answerCall, changeClass, finishCall, loadDesign, loadFile, removeStudents } from './live'
import { text } from './text'
import type { Room } from './useClass'

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function Dashboard({ room }: { room: Room }) {
  const { state, students, calls, clockOffset, send } = room
  const lessons = room.lessons ?? []
  const lesson = lessons.find(({ id }) => id === state?.lessonId)?.slides ?? []
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const waiting = calls.filter(({ coming }) => !coming).length
  // The lesson can get shorter while the class is on a later slide
  const slide = Math.min(state?.slide ?? 0, lesson.length - 1)
  const offline = students.filter((student) => !student.online)
  const byName = [...students].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'th'))
  const byTime = [...calls].sort((a, b) => Number(a.coming) - Number(b.coming) || a.at - b.at)

  return (
    <main className={styles.dashboard}>
      <Panel title={text.classScreen}>
        {!state ? (
          <p className={styles.quiet}>{text.loading}</p>
        ) : (
          <>
            <SegmentedControl
              label={text.screenHint}
              value={state.screen}
              options={SCREENS.map((screen) => ({ value: screen, label: text.screens[screen] }))}
              onChange={(screen) => send(changeClass({ screen: screen as Screen }))}
            />
            {state.screen === 'slides' && lessons.length > 0 && (
              <select
                className={styles.choice}
                aria-label={text.lesson}
                value={lessons.some(({ id }) => id === state.lessonId) ? state.lessonId! : ''}
                onChange={({ target }) => send(changeClass({ lessonId: target.value, slide: 0 }))}
              >
                <option value="" disabled>
                  {text.chooseLesson}
                </option>
                {lessons.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            {state.screen === 'slides' && !lesson.length && <p className={styles.quiet}>{text.noSlides}</p>}
            {state.screen === 'slides' && lesson[slide] && (
              <div className={styles.preview}>
                <SlideView key={slide} slide={lesson[slide]} label={text.slide(slide + 1, lesson.length)} load={loadFile} loadDesign={loadDesign} missing={text.fileMissing} loading={text.loading} still />
              </div>
            )}
            {state.screen === 'slides' && lesson.length > 0 && (
              <div className={styles.slides}>
                <Button disabled={slide <= 0} onClick={() => send(changeClass({ slide: slide - 1 }))}>
                  {text.previous}
                </Button>
                <span role="status">{text.slide(slide + 1, lesson.length)}</span>
                <Button tone="action" disabled={slide >= lesson.length - 1} onClick={() => send(changeClass({ slide: slide + 1 }))}>
                  {text.next}
                </Button>
              </div>
            )}
          </>
        )}
      </Panel>

      <Panel title={text.calls} action={waiting > 0 && <span className={styles.count}>{waiting}</span>}>
        {!calls.length && <p className={styles.quiet}>{text.noCalls}</p>}
        <ul className={styles.list}>
          {byTime.map(({ id, reason, coming, at }) => (
            <li key={id} className={coming ? styles.call : `${styles.call} ${styles.waiting}`}>
              <div>
                <strong>{students.find((student) => student.id === id)?.name ?? text.unknown}</strong>
                <span>{text.reasons[reason]}</span>
                <small>{coming ? text.coming : `${text.waited} ${clock(now + clockOffset - at)}`}</small>
              </div>
              {coming ? (
                <Button onClick={() => send(finishCall(id))}>{text.done}</Button>
              ) : (
                <Button tone="action" onClick={() => send(answerCall(id))}>
                  {text.onTheWay}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={text.students} action={students.length > 0 && <span className={styles.quiet}>{text.online(students.length - offline.length, students.length)}</span>}>
        {!students.length && <p className={styles.quiet}>{text.noStudents}</p>}
        <ul className={styles.list}>
          {byName.map(({ id, name, online }) => (
            <li key={id} className={online ? styles.student : `${styles.student} ${styles.left}`}>
              <strong>{name}</strong>
              <small>{online ? text.isOnline : text.left}</small>
            </li>
          ))}
        </ul>
        {offline.length > 0 && (
          <Button title={text.removeOfflineHint} onClick={() => send(removeStudents(offline.map(({ id }) => id)))}>
            {text.removeOffline}
          </Button>
        )}
      </Panel>
    </main>
  )
}
