import { useId } from 'react'
import styles from './Slider.module.css'

interface Props {
  label: string
  /** 0 to 100. */
  value: number
  /** While it moves. */
  onSlide: (value: number) => void
  /** When it is let go. */
  onDone: (value: number) => void
}

export function Slider({ label, value, onSlide, onDone }: Props) {
  const id = useId()
  const done = ({ currentTarget }: { currentTarget: HTMLInputElement }) => onDone(currentTarget.valueAsNumber)
  return (
    <div>
      <div className={styles.head}>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{value}%</output>
      </div>
      <input
        id={id}
        className={styles.slider}
        type="range"
        value={value}
        onChange={(event) => onSlide(event.target.valueAsNumber)}
        onPointerUp={done}
        onKeyUp={done}
        onBlur={done}
      />
    </div>
  )
}
