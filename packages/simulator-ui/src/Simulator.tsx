import { checkBeforeUpload, findPart, GRID, type Point } from '@digital-lab/parts'
import { compile, updatePart, type CircuitPart } from '@digital-lab/simulator'
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from './components/Button'
import { Canvas } from './canvas/Canvas'
import { useViewport } from './canvas/useViewport'
import { ContextMenu, type MenuItem } from './components/ContextMenu'
import { Resizer } from './components/Resizer'
import { Legend } from './components/Legend'
import { CodePanel } from './code/CodePanel'
import { useSketches } from './code/useSketches'
import { useSafety } from './code/useSafety'
import { useUpload } from './code/useUpload'
import { useText } from './i18n'
import { GroupInspector } from './inspector/GroupInspector'
import { Inspector } from './inspector/Inspector'
import { WireInspector } from './inspector/WireInspector'
import { Palette, type Spawn } from './palette/Palette'
import { SpawnedPart } from './palette/SpawnedPart'
import { loadWork, saveWork } from './savedWork'
import { SimulationWarning } from './SimulationWarning'
import styles from './Simulator.module.css'
import './theme/theme.css'
import { useTheme } from './theme/useTheme'
import { Toolbar } from './toolbar/Toolbar'
import { createPart, useCircuitEditor } from './useCircuitEditor'
import { useClipboard } from './useClipboard'
import { useFiles } from './useFiles'
import { useSize } from './useSize'
import { useSimulation } from './useSimulation'
import { useWiring } from './wires/useWiring'
import { WiringHint } from './wires/WiringHint'

const CODE_WIDTH = 420
/** Leaves room for the other panels. The same as in `.layout` in the CSS. */
const maxCodeWidth = () => Math.min(innerWidth - 28, Math.max(CODE_WIDTH, innerWidth - 480))

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

interface Props {
  /** Whose circuit and code to load and save. Give it as `key` too when it can change. */
  owner?: string
  /** Shown in the toolbar in place of the name of the lab. */
  lead?: ReactNode
}

/** Needs a LanguageProvider around it. */
export function Simulator({ owner, lead }: Props) {
  const text = useText()
  const [saved] = useState(() => loadWork(owner))
  const editor = useCircuitEditor(saved.circuit)
  const wiring = useWiring(editor)
  const viewport = useViewport()
  const { theme, toggleTheme } = useTheme()
  const sketches = useSketches(saved.codes)
  // A button that is held or a knob that is turning. Only becomes a real change, with undo, when it is done
  const [touched, setTouched] = useState<{ id: string; settings: CircuitPart['settings'] } | null>(null)
  const touch = (id: string, settings: CircuitPart['settings'] | null) => setTouched(settings && { id, settings })
  const liveCircuit = useMemo(() => {
    const part = touched && editor.circuit.parts.find(({ id }) => id === touched.id)
    return part ? updatePart(editor.circuit, part.id, { settings: { ...part.settings, ...touched.settings } }) : editor.circuit
  }, [editor.circuit, touched])
  const simulation = useSimulation(liveCircuit, sketches)
  const upload = useUpload()
  const [safe, setSafe] = useSafety()
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeWidth, setCodeWidth] = useSize('code-width', CODE_WIDTH)
  const codeSpace = () => (codeOpen ? Math.min(codeWidth, maxCodeWidth()) : 0)
  const [boardId, setBoardId] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(true)
  const [spawned, setSpawned] = useState<CircuitPart | null>(null)
  const spawnPoint = useRef<Point>({ x: 0, y: 0 })
  const spawnCanceled = useRef(false)

  const placeSpawned = (type: string, rotation: number, settings = spawned?.settings) => {
    const part = createPart(type, spawnPoint.current, rotation, settings)
    setSpawned(part && spawned ? { ...part, id: spawned.id } : part)
  }

  const dragSpawned = ({ type, clientX, clientY }: Spawn) => {
    if (spawnCanceled.current) return
    spawnPoint.current = viewport.toWorld(clientX, clientY)
    if (!spawned) {
      editor.select(null)
      wiring.cancel()
    }
    placeSpawned(type, spawned?.rotation ?? 0)
  }

  const endSpawn = () => {
    setSpawned(null)
    spawnCanceled.current = false
  }

  const dropSpawned = ({ clientX, clientY }: Spawn) => {
    // Letting go over a panel puts the part back
    if (spawned && viewport.ref.current?.contains(document.elementFromPoint(clientX, clientY))) editor.add(spawned)
    endSpawn()
  }

  const addFromList = (type: string) => {
    const part = createPart(type, viewport.worldCenter())
    if (part) editor.add(part)
  }

  const { circuit } = editor
  const { codes: changedCodes } = sketches
  useEffect(() => saveWork({ circuit, codes: changedCodes }, owner), [circuit, changedCodes, owner])

  // Maybe it is fixed now
  const unblock = useEffectEvent(upload.unblock)
  useEffect(() => unblock(), [circuit, changedCodes, safe])

  // Saved work can be anywhere on the canvas. Already in view when the page appears
  const lookAtSaved = useEffectEvent(() => {
    if (saved.circuit.parts.length || saved.circuit.wires.length) viewport.showAll(editor.bounds(), listOpen, codeSpace(), true)
  })
  useLayoutEffect(() => lookAtSaved(), [])

  const clipboard = useClipboard(editor, sketches, viewport)
  const [menuAt, setMenuAt] = useState<Point | null>(null)
  const [fileButton, setFileButton] = useState<HTMLElement | null>(null)
  const files = useFiles(
    editor,
    sketches,
    () => {
      wiring.cancel()
      if (simulation.running) simulation.toggle()
    },
    (circuit) => viewport.showAll(editor.boundsOf(circuit), listOpen, codeSpace()),
  )
  const selectAll = () => editor.selectMany([...editor.circuit.parts, ...editor.circuit.wires].map(({ id }) => id))

  const inspected = spawned ?? liveCircuit.parts.find(({ id }) => id === editor.selected?.id)

  const boards = editor.circuit.parts.filter(({ type }) => findPart(type)?.board)
  const board = boards.find(({ id }) => id === boardId) ?? boards[0] ?? null
  // The code follows the board you click, and stays when you click something else
  if (editor.selected && editor.selected.id !== boardId && boards.includes(editor.selected)) setBoardId(editor.selected.id)
  const codes = boards.map(sketches.checked).join('\0')
  const mistakes = useMemo(() => codes.split('\0').map((code) => !!compile(code).problem), [codes])
  const stoppedBoard = boards.find(({ id }, index) => mistakes[index] || simulation.boards[id]?.problem)
  // With the code open, the mistake is already on the screen
  const floatingPin = Object.values(simulation.boards).flatMap(({ floating }) => floating)[0]
  const codeStopped = !!stoppedBoard && !(codeOpen && stoppedBoard === board)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // These work everywhere, or the browser would save and open its own things
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === 'KeyS' || event.code === 'KeyO')) {
        event.preventDefault()
        if (event.repeat) return
        if (event.code === 'KeyS') files.save()
        else files.open()
        return
      }
      if (event.target instanceof HTMLElement && event.target.closest('textarea, input:not([type=radio]), .cm-editor, pre')) return
      // event.code is the physical key, so shortcuts still work on a Thai keyboard layout
      const undoKey = (event.ctrlKey || event.metaKey) && event.code === 'KeyZ' && !event.shiftKey
      if (event.code === 'KeyS' && !event.repeat && !event.ctrlKey && !event.metaKey) simulation.toggle()
      else if (spawned) {
        if (event.code === 'KeyR' && !event.ctrlKey && !event.metaKey) placeSpawned(spawned.type, (spawned.rotation + 1) % 4)
        else if (event.code === 'KeyF' && !event.ctrlKey && !event.metaKey && findPart(spawned.type)?.flips)
          placeSpawned(spawned.type, spawned.rotation, { ...spawned.settings, flipped: spawned.settings.flipped === 'yes' ? 'no' : 'yes' })
        else if (['Escape', 'Delete', 'Backspace'].includes(event.code)) {
          spawnCanceled.current = true
          setSpawned(null)
        }
      } else if (wiring.draft) {
        if (event.code === 'Escape' || event.code === 'Delete') wiring.cancel()
        else if (event.code === 'Backspace' || undoKey) wiring.stepBack()
        else return
      } else if (event.ctrlKey || event.metaKey) {
        if (undoKey) editor.undo()
        else if (event.code === 'KeyA') selectAll()
        else if (event.code === 'KeyC' && editor.selectedIds.length) clipboard.copy()
        else if (event.code === 'KeyX' && editor.selectedIds.length) clipboard.cut()
        else if (event.code === 'KeyV' && clipboard.canPaste) clipboard.paste()
        else if (event.code === 'KeyZ' || event.code === 'KeyY') editor.redo()
        else return
      } else if (event.code === 'KeyR') editor.rotateSelected()
      else if (event.code === 'KeyF') editor.flipSelected()
      else if (event.code === 'Delete' || event.code === 'Backspace') editor.removeSelected()
      else if (event.code === 'Escape') editor.select(null)
      else if (event.code in ARROWS && editor.selectedIds.length && !(event.target instanceof HTMLInputElement)) {
        const [x, y] = ARROWS[event.code]
        editor.move(editor.selectedIds, { x: x * GRID, y: y * GRID })
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const menuGroups = (): MenuItem[][] => {
    const { selected, selectedWire, selectedIds } = editor
    const remove: MenuItem = {
      label: selectedWire ? text.deleteWire : text.delete,
      icon: 'trash',
      keys: 'Del',
      danger: true,
      onChoose: selectedWire ? editor.removeSelectedWire : editor.removeSelected,
    }
    const paste: MenuItem = {
      label: text.paste,
      icon: 'paste',
      keys: 'Ctrl+V',
      disabled: !clipboard.canPaste,
      onChoose: () => clipboard.paste(menuAt ? viewport.toWorld(menuAt.x, menuAt.y) : undefined),
    }
    const edit: MenuItem[] = [
      { label: text.cut, icon: 'cut', keys: 'Ctrl+X', onChoose: clipboard.cut },
      { label: text.copy, icon: 'copy', keys: 'Ctrl+C', onChoose: clipboard.copy },
      paste,
    ]
    if (selectedWire) return [edit, [remove]]
    if (selectedIds.length) {
      const hasCode = selected && boards.includes(selected) && !codeOpen
      return [
        hasCode ? [{ label: text.showCode, icon: 'code', onChoose: () => setCodeOpen(true) }] : [],
        [
          { label: text.rotate, icon: 'rotate', keys: 'R', onChoose: editor.rotateSelected },
          ...(selected && findPart(selected.type)?.flips ? [{ label: text.flip, icon: 'flip' as const, keys: 'F', onChoose: editor.flipSelected }] : []),
        ],
        edit,
        [remove],
      ]
    }
    const { running, toggle } = simulation
    return [
      [
        paste,
        { label: text.selectAll, icon: 'selectAll', keys: 'Ctrl+A', disabled: !circuit.parts.length && !circuit.wires.length, onChoose: selectAll },
      ],
      [
        { label: text.undo, icon: 'undo', keys: 'Ctrl+Z', disabled: !editor.canUndo, onChoose: editor.undo },
        { label: text.redo, icon: 'redo', keys: 'Ctrl+Y', disabled: !editor.canRedo, onChoose: editor.redo },
      ],
      [
        { label: text.homeHint, icon: 'home', onChoose: () => viewport.showAll(editor.bounds(), listOpen, codeSpace()) },
        { label: running ? text.stop : text.start, icon: running ? 'stop' : 'play', keys: 'S', onChoose: toggle },
      ],
    ]
  }

  return (
    <div
      className={styles.layout}
      style={{ '--code-width': `${codeWidth}px` } as CSSProperties}
      onContextMenu={(event) => {
        // Copy and paste of the browser stay where there is text
        if (!(event.target as Element).closest('input, textarea, .cm-editor, pre')) event.preventDefault()
      }}
    >
      <Canvas
        circuit={liveCircuit}
        spawned={spawned}
        simulation={simulation}
        selectedIds={editor.selectedIds}
        selectedPiece={editor.selectedPiece}
        viewport={viewport}
        wiring={wiring}
        wireColor={editor.wireColor}
        isTaken={editor.isTaken}
        onPress={editor.press}
        onTouch={touch}
        onChangeSettings={editor.changeSettings}
        onSelect={editor.select}
        pulledTips={editor.pulledTips}
        onSelectMany={editor.selectMany}
        onMove={editor.move}
        onMovePlug={editor.movePlug}
        onBend={(id, corners) => editor.changeWire(id, { corners })}
        onMenu={setMenuAt}
      />
      {!editor.circuit.parts.length && !spawned && (
        <div className={styles.empty}>
          <h2>{text.emptyTitle}</h2>
          <p>{listOpen ? text.emptyHint : text.emptyHintFolded}</p>
        </div>
      )}
      <div className={styles.toolbar}>
        <Toolbar
          lead={lead}
          canUndo={editor.canUndo}
          canRedo={editor.canRedo}
          zoom={viewport.view.zoom}
          theme={theme}
          running={simulation.running}
          onUndo={editor.undo}
          onRedo={editor.redo}
          onHome={() => viewport.showAll(editor.bounds(), listOpen, codeSpace())}
          onZoom={viewport.zoomBy}
          onToggleTheme={toggleTheme}
          onToggleRunning={simulation.toggle}
          codeOpen={codeOpen}
          fileOpen={!!fileButton}
          onFile={(button) => setFileButton(fileButton ? null : button)}
          onToggleCode={() => setCodeOpen(!codeOpen)}
        />
      </div>
      <aside className={styles.palette}>
        <Palette
          open={listOpen}
          onToggle={() => setListOpen(!listOpen)}
          onAdd={addFromList}
          onDrag={dragSpawned}
          onDrop={dropSpawned}
          onCancel={endSpawn}
        />
      </aside>
      {codeOpen && (
        <aside className={board ? `${styles.code} ${styles.withBoard}` : styles.code}>
          <Resizer
            label={text.resizeCode}
            edge="left"
            measure={codeSpace}
            value={codeWidth}
            min={320}
            max={maxCodeWidth}
            normal={CODE_WIDTH}
            onResize={setCodeWidth}
          />
          <CodePanel
            boards={boards}
            board={board}
            sketches={sketches}
            running={simulation.running}
            state={board ? simulation.boards[board.id] : undefined}
            upload={upload}
            parts={circuit.parts}
            safe={safe}
            onSafe={setSafe}
            onUpload={() => {
              if (!board) return
              const finding = safe && checkBeforeUpload(circuit, board.id, sketches.written(board))[0]
              if (finding) return upload.block(finding)
              // So the Serial Monitor shows the real board
              if (simulation.running) simulation.toggle()
              upload.upload(sketches.written(board))
            }}
            onClearSimulated={() => board && simulation.clearPrinted(board.id)}
            onChoose={editor.select}
            onAddBoard={() => addFromList('arduino-uno')}
          />
        </aside>
      )}
      {inspected && (
        <aside className={styles.inspector}>
          <Inspector
            part={inspected}
            onChange={editor.changeSettings}
            onTouch={touch}
            onRotate={editor.rotateSelected}
            onFlip={editor.flipSelected}
            onDelete={editor.removeSelected}
            onShowCode={codeOpen ? undefined : () => setCodeOpen(true)}
          />
        </aside>
      )}
      {editor.selectedIds.length > 1 && (
        <aside className={styles.inspector}>
          <GroupInspector
            count={editor.selectedIds.length}
            onRotate={editor.rotateSelected}
            onDelete={editor.removeSelected}
          />
        </aside>
      )}
      {editor.selectedWire && (
        <aside className={styles.inspector}>
          <WireInspector
            wire={editor.selectedWire}
            onColor={(color) => editor.changeWire(editor.selectedWire!.id, { color })}
            piece={editor.selectedPiece}
            onDeletePiece={editor.removeSelected}
            onDelete={editor.removeSelectedWire}
          />
        </aside>
      )}
      {wiring.draft && (
        <div className={styles.hint}>
          <WiringHint pinTaken={wiring.draft.pinTaken} onCancel={wiring.cancel} />
        </div>
      )}
      {!wiring.draft && simulation.running && (simulation.hasShort || simulation.burntPart || codeStopped || floatingPin) && (
        <div className={styles.hint}>
          <SimulationWarning
            hasShort={simulation.hasShort}
            burntPart={simulation.burntPart}
            floatingPin={codeStopped ? undefined : floatingPin}
            onReplace={simulation.replaceBurnt}
            onShowCode={() => {
              setCodeOpen(true)
              if (stoppedBoard) editor.select(stoppedBoard.id)
            }}
          />
        </div>
      )}
      {files.notice && !wiring.draft && !simulation.running && (
        <div className={styles.hint}>
          <Legend>
            {files.notice.message}
            {files.notice.before && <Button onClick={files.undo}>{text.undo}</Button>}
          </Legend>
        </div>
      )}
      {fileButton && (
        <ContextMenu
          label={text.file}
          at={{ x: fileButton.getBoundingClientRect().left, y: fileButton.getBoundingClientRect().bottom + 10 }}
          opener={fileButton}
          groups={[
            [{ label: text.new, icon: 'file', disabled: files.isEmpty, onChoose: files.startNew }],
            [
              { label: text.open, icon: 'open', keys: 'Ctrl+O', onChoose: files.open },
              { label: text.save, icon: 'save', keys: 'Ctrl+S', disabled: files.isEmpty, onChoose: files.save },
            ],
          ]}
          onClose={() => setFileButton(null)}
        />
      )}
      {menuAt && (
        <ContextMenu key={`${menuAt.x} ${menuAt.y}`} label={text.menu} at={menuAt} groups={menuGroups()} onClose={() => setMenuAt(null)} />
      )}
      {spawned && <SpawnedPart part={spawned} view={viewport.view} />}
    </div>
  )
}
