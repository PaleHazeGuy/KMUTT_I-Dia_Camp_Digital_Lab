import { LAB_NAME } from '@digital-lab/shared'
import type { ReactNode } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { LanguageButton } from '../components/LanguageButton'
import { useText } from '../i18n'
import styles from './Toolbar.module.css'

interface Props {
  lead?: ReactNode
  canUndo: boolean
  canRedo: boolean
  zoom: number
  theme: string
  running: boolean
  codeOpen: boolean
  fileOpen: boolean
  onFile: (button: HTMLElement) => void
  onUndo: () => void
  onRedo: () => void
  onHome: () => void
  onZoom: (factor: number) => void
  onToggleTheme: () => void
  onToggleRunning: () => void
  onToggleCode: () => void
}

export function Toolbar({ lead, canUndo, canRedo, zoom, theme, running, codeOpen, fileOpen, ...on }: Props) {
  const text = useText()
  return (
    <header className={lead ? `${styles.toolbar} ${styles.withLead}` : styles.toolbar}>
      {lead ? <div className={styles.group}>{lead}</div> : <h1 className={`${styles.group} ${styles.brand}`}>{LAB_NAME}</h1>}

      <div className={styles.group}>
        <Button
          className={fileOpen ? styles.pressed : ''}
          tone="plain"
          title={text.file}
          aria-haspopup="menu"
          aria-expanded={fileOpen}
          onClick={(event) => on.onFile(event.currentTarget)}
        >
          <Icon name="file" />
          <span className={styles.label}>{text.file}</span>
        </Button>
      </div>

      <div className={styles.group}>
        <Button tone="plain" title={`${text.undo} (Ctrl+Z)`} disabled={!canUndo} onClick={on.onUndo}>
          <Icon name="undo" />
          <span className={styles.label}>{text.undo}</span>
        </Button>
        <Button tone="plain" title={`${text.redo} (Ctrl+Y)`} disabled={!canRedo} onClick={on.onRedo}>
          <Icon name="redo" />
          <span className={styles.label}>{text.redo}</span>
        </Button>
      </div>

      <span className={styles.spacer} />

      <div className={styles.group}>
        <Button tone="plain" title={text.homeHint} onClick={on.onHome}>
          <Icon name="home" />
          <span className={styles.label}>{text.home}</span>
        </Button>
        <span className={styles.divider} />
        <Button tone="plain" title={text.zoomOut} aria-label={text.zoomOut} onClick={() => on.onZoom(1 / 1.25)}>
          <Icon name="minus" />
        </Button>
        <span className={styles.zoom}>{Math.round(zoom * 100)}%</span>
        <Button tone="plain" title={text.zoomIn} aria-label={text.zoomIn} onClick={() => on.onZoom(1.25)}>
          <Icon name="plus" />
        </Button>
      </div>

      <div className={styles.group}>
        <Button tone="plain" title={text.themeHint} onClick={on.onToggleTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          <span className={styles.label}>{theme === 'dark' ? text.lightTheme : text.darkTheme}</span>
        </Button>
        <span className={styles.divider} />
        <LanguageButton labelClass={styles.label} />
      </div>

      <div className={styles.group}>
        <Button className={codeOpen ? styles.pressed : ''} tone="plain" title={text.codeHint} aria-pressed={codeOpen} onClick={on.onToggleCode}>
          <Icon name="code" />
          <span className={styles.label}>{text.code}</span>
        </Button>
        <Button
          className={styles.run}
          tone={running ? 'normal' : 'action'}
          title={`${running ? text.stop : text.start} (S)`}
          onClick={on.onToggleRunning}
        >
          <Icon name={running ? 'stop' : 'play'} />
          <span className={styles.runLabel}>{running ? text.stop : text.start}</span>
        </Button>
      </div>
    </header>
  )
}
