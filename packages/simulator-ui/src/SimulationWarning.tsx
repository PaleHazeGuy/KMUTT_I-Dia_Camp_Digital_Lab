import { Button } from './components/Button'
import { Icon } from './components/Icon'
import { Legend } from './components/Legend'
import { useText } from './i18n'
import styles from './Simulator.module.css'

export function SimulationWarning({ hasShort, onReplace }: { hasShort: boolean; onReplace: () => void }) {
  const text = useText()
  return (
    <Legend>
      <span className={styles.warning}>
        <Icon name="warning" />
      </span>
      {hasShort ? text.shortCircuit : text.burntOut}
      {!hasShort && <Button onClick={onReplace}>{text.replaceBurnt}</Button>}
    </Legend>
  )
}
