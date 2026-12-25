import { useId } from 'react'
import styles from './ColorPicker.module.css'

interface Props<Value extends string> {
  label: string
  value: Value
  options: { value: Value; label: string; fill: string }[]
  onChange: (value: Value) => void
}

export function ColorPicker<Value extends string>({ label, value, options, onChange }: Props<Value>) {
  const name = useId()
  return (
    <fieldset className={styles.field}>
      <legend className={styles.legend}>
        {label}: {options.find((option) => option.value === value)?.label}
      </legend>
      <div className={styles.colors}>
        {options.map((option) => (
          <label key={option.value} className={styles.color} title={option.label}>
            <input
              type="radio"
              name={name}
              aria-label={option.label}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span style={{ background: option.fill }} />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
