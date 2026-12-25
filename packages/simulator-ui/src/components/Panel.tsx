import type { ReactNode } from 'react'
import { Icon } from './Icon'
import styles from './Panel.module.css'

interface Props {
  title: string
  children: ReactNode
  /** Only for panels that can be folded away. */
  open?: boolean
  onToggle?: () => void
  /** A button on the right of the title. */
  action?: ReactNode
}

export function Panel({ title, children, open = true, onToggle, action }: Props) {
  return (
    <section className={open ? styles.panel : `${styles.panel} ${styles.folded}`} aria-label={title}>
      <header className={onToggle ? `${styles.title} ${styles.foldable}` : styles.title}>
        <h2>
          {onToggle ? (
            <button type="button" className={styles.toggle} aria-expanded={open} onClick={onToggle}>
              {title}
              <Icon name={open ? 'up' : 'down'} />
            </button>
          ) : (
            title
          )}
        </h2>
        {action}
      </header>
      {open && children}
    </section>
  )
}
