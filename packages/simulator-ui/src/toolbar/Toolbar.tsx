import { LAB_NAME } from '@digital-lab/shared'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { useText } from '../i18n'
import styles from './Toolbar.module.css'

interface Props {
  canUndo: boolean
  canRedo: boolean
  zoom: number
  theme: string
  onUndo: () => void
  onRedo: () => void
  onHome: () => void
  onZoom: (factor: number) => void
  onToggleTheme: () => void
}

export function Toolbar({ canUndo, canRedo, zoom, theme, onUndo, onRedo, onHome, onZoom, onToggleTheme }: Props) {
  const text = useText()
  return (
    <header className={styles.toolbar}>
      <h1 className={`${styles.group} ${styles.brand}`}>{LAB_NAME}</h1>

      <div className={styles.group}>
        <Button tone="plain" title={`${text.undo} (Ctrl+Z)`} disabled={!canUndo} onClick={onUndo}>
          <Icon name="undo" />
          <span className={styles.label}>{text.undo}</span>
        </Button>
        <Button tone="plain" title={`${text.redo} (Ctrl+Y)`} disabled={!canRedo} onClick={onRedo}>
          <Icon name="redo" />
          <span className={styles.label}>{text.redo}</span>
        </Button>
      </div>

      <span className={styles.spacer} />

      <div className={styles.group}>
        <Button tone="plain" title={text.homeHint} onClick={onHome}>
          <Icon name="home" />
          <span className={styles.label}>{text.home}</span>
        </Button>
        <span className={styles.divider} />
        <Button tone="plain" title={text.zoomOut} aria-label={text.zoomOut} onClick={() => onZoom(1 / 1.25)}>
          <Icon name="minus" />
        </Button>
        <span className={styles.zoom}>{Math.round(zoom * 100)}%</span>
        <Button tone="plain" title={text.zoomIn} aria-label={text.zoomIn} onClick={() => onZoom(1.25)}>
          <Icon name="plus" />
        </Button>
      </div>

      <div className={styles.group}>
        <Button tone="plain" title={text.themeHint} onClick={onToggleTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          <span className={styles.label}>{theme === 'dark' ? text.lightTheme : text.darkTheme}</span>
        </Button>
      </div>
    </header>
  )
}
