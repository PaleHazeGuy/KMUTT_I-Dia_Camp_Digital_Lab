import type { ReactNode } from 'react'
import { Icon } from './Icon'
import styles from './Panel.module.css'

interface Props {
  title: string
  children: ReactNode
  /** Only for panels that can be folded away. */
  open?: boolean
  onToggle?: () => void
}

export function Panel({ title, children, open = true, onToggle }: Props) {
  return (
    <section className={styles.panel} aria-label={title}>
      <h2 className={styles.title}>
        {onToggle ? (
          <button type="button" className={styles.toggle} aria-expanded={open} onClick={onToggle}>
            {title}
            <Icon name={open ? 'up' : 'down'} />
          </button>
        ) : (
          title
        )}
      </h2>
      {open && children}
    </section>
  )
}
