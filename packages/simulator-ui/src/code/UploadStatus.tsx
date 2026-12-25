import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { useText } from '../i18n'
import styles from './UploadStatus.module.css'
import type { Upload } from './useUpload'

const LINUX_COMMAND = 'sudo usermod -aG dialout $USER'

const isLinux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)
const isWindows = /Windows/.test(navigator.userAgent)

export function UploadStatus({ upload: { status, dismiss }, hasMistake }: { upload: Upload; hasMistake: boolean }) {
  const text = useText()
  if (!status) return null
  if (status.step === 'failed') {
    const { code, detail, line } = status.error
    // The simulator already explains this one in easier words
    const linuxHelp = isLinux && code === 'portBusy'
    const known = code === 'mistake' && hasMistake
    return (
      <div className={styles.status} role="alert">
        <span className={styles.warning}>
          <Icon name="warning" />
        </span>
        <span className={styles.message}>
          {known ? text.fixFirst : linuxHelp ? text.linuxAccess : text.uploadProblems[code]}
          {isWindows && code === 'noneChosen' && ` ${text.windowsDriver}`}
          {linuxHelp && (
            <>
              <span className={styles.command}>
                <code>{LINUX_COMMAND}</code>
                <Button title={text.copy} aria-label={text.copy} onClick={() => navigator.clipboard.writeText(LINUX_COMMAND)}>
                  <Icon name="copy" />
                </Button>
              </span>
              {text.linuxBusy}
            </>
          )}
          {code === 'mistake' && !known && (
            <span className={styles.detail}>
              {line && <b>{text.line(line)} </b>}
              {detail}
            </span>
          )}
        </span>
        <Button onClick={dismiss}>{text.close}</Button>
      </div>
    )
  }
  const percent = status.step === 'sending' ? Math.round(status.progress * 100) : null
  return (
    <div className={styles.status} role="status">
      <span className={styles.message}>
        {text.uploading[status.step]}
        {percent !== null && <progress className={styles.progress} max={100} value={percent} aria-label={text.upload} />}
      </span>
    </div>
  )
}
