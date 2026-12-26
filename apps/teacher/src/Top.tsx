import { Button, Icon, useTheme } from '@digital-lab/simulator-ui'
import type { ReactNode } from 'react'
import styles from './App.module.css'
import { leave } from './live'
import { text } from './text'

export function Top({ email, children }: { email?: string; children?: ReactNode }) {
  const { theme, toggleTheme } = useTheme()
  return (
    <header className={styles.top}>
      <h1 className={styles.brand}>{text.title}</h1>
      {children && <nav className={`${styles.group} ${styles.tabs}`}>{children}</nav>}
      <span className={styles.spacer} />
      <div className={styles.group}>
        <Button tone="plain" onClick={toggleTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          {theme === 'dark' ? text.light : text.dark}
        </Button>
        {email && (
          <Button tone="plain" title={email} onClick={leave}>
            {text.signOut}
          </Button>
        )}
      </div>
    </header>
  )
}
