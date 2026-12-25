import { findPart } from '@digital-lab/parts'
import { compile, type CircuitPart } from '@digital-lab/simulator'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { Resizer } from '../components/Resizer'
import { SegmentedControl } from '../components/SegmentedControl'
import { useLanguage, useText } from '../i18n'
import { useSize } from '../useSize'
import styles from './CodePanel.module.css'
import { KeyboardHelp } from './KeyboardHelp'
import type { BoardState } from './useBoards'
import type { Sketches } from './useSketches'

const SERIAL_HEIGHT = 120
/** What the editor keeps, the same as in the CSS. */
const MIN_EDITOR = 160

const CodeEditor = lazy(() => import('./CodeEditor'))

interface Props {
  boards: CircuitPart[]
  /** The board whose code is open. */
  board: CircuitPart | null
  sketches: Sketches
  running: boolean
  state?: BoardState
  onChoose: (id: string) => void
  onAddBoard: () => void
}

export function CodePanel({ boards, board, sketches, running, state, onChoose, onAddBoard }: Props) {
  const text = useText()
  const language = useLanguage()
  const [jump, setJump] = useState(0)
  const checked = board ? sketches.checked(board) : ''
  const mistake = useMemo(() => compile(checked).problem, [checked])
  const [serialHeight, setSerialHeight] = useSize('serial-height', SERIAL_HEIGHT)
  const editor = useRef<HTMLDivElement>(null)
  const output = useRef<HTMLPreElement>(null)
  const printed = state?.printed ?? ''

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
    <Panel title={text.code} action={<KeyboardHelp />}>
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
      {/\bSerial\b/.test(checked) && (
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
          <h3>{text.serial}</h3>
          <pre ref={output} tabIndex={0} style={{ height: serialHeight }}>
            {printed || <span className={styles.empty}>{running ? text.serialQuiet : text.serialStopped}</span>}
          </pre>
        </section>
      )}
    </Panel>
  )
}
