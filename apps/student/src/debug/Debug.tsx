import type { Screen } from '@digital-lab/shared'
import { Button, Panel, SegmentedControl } from '@digital-lab/simulator-ui'
import { staff, student, useClassroom } from '../classroom'
import styles from './Debug.module.css'

const SCREENS: { value: Screen; label: string }[] = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'slides', label: 'Slides' },
  { value: 'simulator', label: 'Simulator' },
]

/** Only for us, so it is in English and not in text.ts. */
export default function Debug() {
  const { name, screen, slide, lesson, call } = useClassroom()
  return (
    <aside className={styles.debug}>
      <Panel title="Debug">
        {name === null ? (
          <>
            <p>Nobody has joined on this PC.</p>
            <Button onClick={() => student.join('Test Student')}>Join as Test Student</Button>
          </>
        ) : (
          <>
            <SegmentedControl label="Class Screen" value={screen} options={SCREENS} onChange={(value) => staff.show(value as Screen)} />
            {screen === 'slides' && !lesson.length && <p>No slides on this PC. Open the app once without ?debug to get the lesson.</p>}
            {screen === 'slides' && lesson.length > 0 && (
              <div className={styles.slides}>
                <Button disabled={slide <= 0} onClick={() => staff.goToSlide(slide - 1)}>
                  Previous
                </Button>
                <span>
                  {slide + 1} / {lesson.length}
                </span>
                <Button disabled={slide >= lesson.length - 1} onClick={() => staff.goToSlide(slide + 1)}>
                  Next
                </Button>
              </div>
            )}
            <p>
              {!call ? 'No staff call.' : `${name} calls: ${call.reason} (${call.coming ? 'staff on the way' : 'waiting'})`}
            </p>
            {call && !call.coming && <Button onClick={staff.answerCall}>Answer: On the Way</Button>}
            {call && <Button onClick={staff.finishCall}>Call Is Done</Button>}
            <Button tone="danger" onClick={student.leave}>
              Leave Class
            </Button>
          </>
        )}
      </Panel>
    </aside>
  )
}
