import { findPart } from '@digital-lab/parts'
import { compile, type CircuitPart } from '@digital-lab/simulator'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { SegmentedControl } from '../components/SegmentedControl'
import { useLanguage, useText } from '../i18n'
import styles from './CodePanel.module.css'
import type { BoardState } from './useBoards'
import type { Sketches } from './useSketches'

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
    <Panel title={text.code}>
      {boards.length > 1 && (
        <SegmentedControl
          label={text.board}
          value={board.id}
          options={boards.map(({ id }, index) => ({ value: id, label: `${name} ${index + 1}` }))}
          onChange={onChoose}
        />
      )}
      <div className={styles.editor}>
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
          <h3>{text.serial}</h3>
          <pre ref={output} tabIndex={0}>
            {printed || <span className={styles.empty}>{running ? text.serialQuiet : text.serialStopped}</span>}
          </pre>
        </section>
      )}
    </Panel>
  )
}
