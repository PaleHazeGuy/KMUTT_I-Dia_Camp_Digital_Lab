import { findPart } from '@digital-lab/parts'
import { compile, type CircuitPart } from '@digital-lab/simulator'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { Resizer } from '../components/Resizer'
import { Switch } from '../components/Switch'
import { SegmentedControl } from '../components/SegmentedControl'
import { useLanguage, useText } from '../i18n'
import { useSize } from '../useSize'
import styles from './CodePanel.module.css'
import { KeyboardHelp } from './KeyboardHelp'
import type { BoardState } from './useBoards'
import type { Sketches } from './useSketches'
import { UploadStatus } from './UploadStatus'
import type { Upload } from './useUpload'

const SERIAL_HEIGHT = 120
/** What the editor keeps, the same as in the CSS. */
const MIN_EDITOR = 160

/** Things a real Arduino can do and the simulator can't. */
const ONLY_REAL = ['noLibrary', 'notYet', 'notSupported']

const CodeEditor = lazy(() => import('./CodeEditor'))

interface Props {
  boards: CircuitPart[]
  /** The board whose code is open. */
  board: CircuitPart | null
  sketches: Sketches
  running: boolean
  state?: BoardState
  upload: Upload
  parts: CircuitPart[]
  /** Check the circuit before every upload. */
  safe: boolean
  onSafe: (safe: boolean) => void
  onUpload: () => void
  onClearSimulated: () => void
  onChoose: (id: string) => void
  onAddBoard: () => void
}

export function CodePanel({ boards, board, sketches, running, state, upload, parts, safe, onSafe, onUpload, onClearSimulated, onChoose, onAddBoard }: Props) {
  const text = useText()
  const language = useLanguage()
  const [jump, setJump] = useState(0)
  const checked = board ? sketches.checked(board) : ''
  const mistake = useMemo(() => compile(checked).problem, [checked])
  const [serialHeight, setSerialHeight] = useSize('serial-height', SERIAL_HEIGHT)
  const editor = useRef<HTMLDivElement>(null)
  const output = useRef<HTMLPreElement>(null)
  // The simulation goes first, because it was started on purpose
  const real = !running && upload.printed !== null
  const printed = (real ? upload.printed : state?.printed) ?? ''

  useEffect(() => {
    output.current?.scrollTo(0, output.current.scrollHeight)
  }, [printed])

  if (!board)
    return (
      <Panel title={text.code}>
        <p className={styles.empty}>{text.noBoard}</p>
        <Button onClick={onAddBoard}>{text.addBoard}</Button>
      </Panel>
    )

  const code = sketches.written(board)
  // While typing, the old problem may already be fixed
  const problem = code === checked ? (mistake ?? state?.problem ?? null) : null
  const name = findPart(board.type)?.text[language].name ?? ''

  return (
    <Panel title={text.code} action={
        <>
          {upload.plugged ? (
            <>
              <Switch label={text.safety} hint={text.safetyHint} on={safe} onChange={onSafe} />
              <Button className={styles.upload} title={text.uploadHint} disabled={upload.busy} onClick={onUpload}>
                <Icon name="upload" />
                {text.upload}
              </Button>
            </>
          ) : (
            <Button className={styles.upload} title={text.connectHint} disabled={upload.busy} onClick={upload.connect}>
              <Icon name="usb" />
              {text.connect}
            </Button>
          )}
          <KeyboardHelp />
        </>
      }
    >
      {boards.length > 1 && (
        <SegmentedControl
          label={text.board}
          value={board.id}
          options={boards.map(({ id }, index) => ({ value: id, label: `${name} ${index + 1}` }))}
          onChange={onChoose}
        />
      )}
      <div ref={editor} className={styles.editor}>
        <Suspense fallback={null}>
          <CodeEditor key={board.id} code={code} problem={problem} jump={jump} onChange={(code) => sketches.write(board.id, code)} />
        </Suspense>
      </div>
      <div role="status">
        {problem && (
          <button type="button" className={styles.problem} onClick={() => setJump(jump + 1)}>
            <Icon name="warning" />
            <span>
              {problem.to > 0 && <b>{text.line(code.slice(0, problem.from).split('\n').length)} </b>}
              {text.problems[problem.code](problem.name ?? '', problem.hint)}
            </span>
          </button>
        )}
      </div>
      <UploadStatus upload={upload} parts={parts} onShow={onChoose} hasMistake={!!mistake && !ONLY_REAL.includes(mistake.code)} />
      {(/\bSerial\b/.test(checked) || real) && (
        <section className={styles.serial} aria-label={text.serial}>
          <Resizer
            label={text.resizeSerial}
            edge="top"
            measure={() => output.current!.offsetHeight}
            value={serialHeight}
            min={60}
            max={() => output.current!.offsetHeight + Math.max(0, editor.current!.offsetHeight - MIN_EDITOR)}
            normal={SERIAL_HEIGHT}
            onResize={setSerialHeight}
          />
          <header>
            <h3>{text.serial}</h3>
            {real && <span className={styles.source}>{text.fromBoard}</span>}
            <button
              type="button"
              className={styles.clear}
              title={text.clearSerial}
              aria-label={text.clearSerial}
              disabled={!printed}
              onClick={real ? upload.clear : onClearSimulated}
            >
              <Icon name="trash" />
            </button>
          </header>
          <pre ref={output} tabIndex={0} style={{ height: serialHeight }}>
            {printed || <span className={styles.empty}>{real ? text.boardQuiet : running ? text.serialQuiet : text.serialStopped}</span>}
          </pre>
        </section>
      )}
    </Panel>
  )
}
