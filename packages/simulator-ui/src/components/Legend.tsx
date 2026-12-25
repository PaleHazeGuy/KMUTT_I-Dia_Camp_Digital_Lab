import type { ReactNode } from 'react'
import styles from './Legend.module.css'

/** A bar with a short message. Can also hold an icon in front and a button at the end. */
export function Legend({ children }: { children: ReactNode }) {
  return (
    <div className={styles.legend} role="status">
      {children}
    </div>
  )
}
