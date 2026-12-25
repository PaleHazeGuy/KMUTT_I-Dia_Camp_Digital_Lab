import styles from './Switch.module.css'

interface Props {
  label: string
  hint: string
  on: boolean
  onChange: (on: boolean) => void
}

export function Switch({ label, hint, on, onChange }: Props) {
  return (
    <button type="button" role="switch" className={styles.switch} aria-checked={on} title={hint} onClick={() => onChange(!on)}>
      {label}
      <span className={styles.track} />
    </button>
  )
}
