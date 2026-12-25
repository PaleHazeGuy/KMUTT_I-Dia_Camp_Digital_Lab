import { LAB_NAME } from '@digital-lab/shared'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { useLanguage, useText, useToggleLanguage } from '../i18n'
import styles from './Toolbar.module.css'

/** By the language that is on now: how to get to the other one. */
const LANGUAGES = {
  en: { label: 'ไทย', title: 'เปลี่ยนเป็นภาษาไทย' },
  th: { label: 'EN', title: 'Change to English' },
}

interface Props {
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

export function Toolbar({ canUndo, canRedo, zoom, theme, running, codeOpen, fileOpen, ...on }: Props) {
  const text = useText()
  const language = useLanguage()
  const toggleLanguage = useToggleLanguage()
  return (
    <header className={styles.toolbar}>
      <h1 className={`${styles.group} ${styles.brand}`}>{LAB_NAME}</h1>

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
        {/* In the other language, for people who can't read this one */}
        <Button tone="plain" title={LANGUAGES[language].title} lang={language === 'th' ? 'en' : 'th'} onClick={toggleLanguage}>
          <Icon name="globe" />
          <span className={styles.label}>{LANGUAGES[language].label}</span>
        </Button>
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
