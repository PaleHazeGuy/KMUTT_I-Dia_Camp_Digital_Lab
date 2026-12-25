import { findPart, type Finding } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { useLanguage, useText } from '../i18n'
import type { UiText } from '../i18n/en'
import styles from './UploadStatus.module.css'
import type { Upload } from './useUpload'

const LINUX_COMMAND = 'sudo usermod -aG dialout $USER'

const isLinux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)
const isWindows = /Windows/.test(navigator.userAgent)

interface Props {
  upload: Upload
  /** The simulator already shows a mistake in the code. */
  hasMistake: boolean
  parts: CircuitPart[]
  onShow: (partId: string) => void
}

function explain(finding: Finding, { findings }: UiText, nameOf: (partId: string) => string) {
  const number = (pin: string) => pin.replace('D', '')
  switch (finding.kind) {
    case 'short':
      return findings.short
    case 'burns':
      return findings.burns(nameOf(finding.partId))
    case 'otherPin':
      return findings.otherPin(nameOf(finding.partId), number(finding.pin), number(finding.used))
    case 'noPinMode':
    case 'nothingThere':
      return findings[finding.kind](number(finding.pin))
    case 'neverLights':
    case 'unused':
      return findings[finding.kind](nameOf(finding.partId), number(finding.pin))
  }
}

export function UploadStatus({ upload: { status, dismiss }, hasMistake, parts, onShow }: Props) {
  const text = useText()
  const language = useLanguage()
  if (!status) return null
  const nameOf = (partId: string) => findPart(parts.find(({ id }) => id === partId)?.type ?? '')?.text[language].name ?? ''
  if (status.step === 'blocked') {
    const { finding } = status
    return (
      <div className={styles.status} role="alert">
        <span className={styles.warning}>
          <Icon name="warning" />
        </span>
        <span className={styles.message}>
          <b>{text.notUploaded}</b> {explain(finding, text, nameOf)}
        </span>
        {'partId' in finding ? (
          <Button onClick={() => onShow(finding.partId)}>{text.showMe}</Button>
        ) : (
          <Button onClick={dismiss}>{text.close}</Button>
        )}
      </div>
    )
  }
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
