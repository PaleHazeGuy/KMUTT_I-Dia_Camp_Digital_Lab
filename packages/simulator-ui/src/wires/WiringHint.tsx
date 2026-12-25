import { Button } from '../components/Button'
import { useText } from '../i18n'
import styles from './WiringHint.module.css'

export function WiringHint({ pinTaken, onCancel }: { pinTaken?: boolean; onCancel: () => void }) {
  const text = useText()
  return (
    <div className={styles.hint} role="status">
      {pinTaken ? text.pinTaken : text.wiringHint}
      <Button title={`${text.cancel} (Esc)`} onClick={onCancel}>
        {text.cancel}
      </Button>
    </div>
  )
}
