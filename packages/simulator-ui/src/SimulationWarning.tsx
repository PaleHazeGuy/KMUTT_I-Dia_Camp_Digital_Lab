import { findPart } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { Button } from './components/Button'
import { Icon } from './components/Icon'
import { Legend } from './components/Legend'
import { useLanguage, useText } from './i18n'
import styles from './Simulator.module.css'

interface Props {
  hasShort: boolean
  burntPart: CircuitPart | null
  /** A pin the code reads while nothing is connected to it. */
  floatingPin?: string
  onReplace: () => void
  onShowCode: () => void
}

export function SimulationWarning({ hasShort, burntPart, floatingPin, onReplace, onShowCode }: Props) {
  const text = useText()
  const language = useLanguage()
  const definition = burntPart && findPart(burntPart.type)
  // Nothing is broken, so it must be the code
  if (!hasShort && !definition)
    return (
      <Legend>
        <span className={styles.warning}>
          <Icon name="warning" />
        </span>
        {floatingPin ? text.floating(floatingPin) : text.codeStopped}
        {!floatingPin && <Button onClick={onShowCode}>{text.showCode}</Button>}
      </Legend>
    )
  const name = definition?.text[language].name ?? ''
  const broken = definition?.limit?.then === 'shorts' ? text.blewUp(name) : text.burntOut(name)
  return (
    <Legend>
      <span className={styles.warning}>
        <Icon name="warning" />
      </span>
      {hasShort ? text.shortCircuit : broken}
      {/* A new battery would only blow up again while the short is still there */}
      {!hasShort && <Button onClick={onReplace}>{text.replaceBurnt(name)}</Button>}
    </Legend>
  )
}
