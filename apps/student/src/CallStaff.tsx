import { REASONS } from '@digital-lab/shared'
import { Button, ContextMenu, Icon } from '@digital-lab/simulator-ui'
import { useState } from 'react'
import styles from './CallStaff.module.css'
import { student, useClassroom } from './classroom'
import { useText } from './text'

export function CallStaff() {
  const text = useText()
  const { call } = useClassroom()
  const [button, setButton] = useState<HTMLElement | null>(null)
  const status = !call ? text.callStaff : call.coming ? text.coming : text.waiting
  const about = !call ? text.callHint : call.coming ? text.comingHint : text.waitingForStaff

  return (
    <>
      <Button
        className={!call ? styles.call : call.coming ? `${styles.call} ${styles.coming}` : `${styles.call} ${styles.waiting}`}
        tone="plain"
        title={about}
        aria-haspopup="menu"
        aria-expanded={!!button}
        onClick={(event) => setButton(button ? null : event.currentTarget)}
      >
        <Icon name="hand" />
        <span>{status}</span>
      </Button>
      <span className={styles.spoken} role="status">
        {call && about}
      </span>
      {button && (
        <ContextMenu
          label={about}
          at={{ x: button.getBoundingClientRect().left, y: button.getBoundingClientRect().bottom + 10 }}
          opener={button}
          groups={[
            call
              ? [{ label: text.cancelCall, icon: 'trash', danger: true, onChoose: student.cancelCall }]
              : REASONS.map((reason) => ({ label: text.reasons[reason], onChoose: () => student.callStaff(reason) })),
          ]}
          onClose={() => setButton(null)}
        />
      )}
    </>
  )
}
