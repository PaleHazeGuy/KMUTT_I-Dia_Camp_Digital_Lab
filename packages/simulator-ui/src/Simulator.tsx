import { findPart, GRID, type Point } from '@digital-lab/parts'
import { compile, type CircuitPart } from '@digital-lab/simulator'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from './canvas/Canvas'
import { useViewport } from './canvas/useViewport'
import { CodePanel } from './code/CodePanel'
import { useSketches } from './code/useSketches'
import { useText } from './i18n'
import { GroupInspector } from './inspector/GroupInspector'
import { Inspector } from './inspector/Inspector'
import { WireInspector } from './inspector/WireInspector'
import { Palette, type Spawn } from './palette/Palette'
import { SpawnedPart } from './palette/SpawnedPart'
import { SimulationWarning } from './SimulationWarning'
import styles from './Simulator.module.css'
import './theme/theme.css'
import { useTheme } from './theme/useTheme'
import { Toolbar } from './toolbar/Toolbar'
import { createPart, useCircuitEditor } from './useCircuitEditor'
import { useSimulation } from './useSimulation'
import { useWiring } from './wires/useWiring'
import { WiringHint } from './wires/WiringHint'

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

export function Simulator() {
  const text = useText()
  const editor = useCircuitEditor()
  const wiring = useWiring(editor)
  const viewport = useViewport()
  const { theme, toggleTheme } = useTheme()
  const sketches = useSketches()
  const simulation = useSimulation(editor.circuit, sketches)
  const [codeOpen, setCodeOpen] = useState(false)
  const [boardId, setBoardId] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(true)
  const [spawned, setSpawned] = useState<CircuitPart | null>(null)
  const spawnPoint = useRef<Point>({ x: 0, y: 0 })
  const spawnCanceled = useRef(false)

  const placeSpawned = (type: string, rotation: number) => {
    const part = createPart(type, spawnPoint.current, rotation)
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

  const inspected = spawned ?? editor.selected

  const boards = editor.circuit.parts.filter(({ type }) => findPart(type)?.board)
  const board = boards.find(({ id }) => id === boardId) ?? boards[0] ?? null
  // The code follows the board you click, and stays when you click something else
  if (editor.selected && editor.selected.id !== boardId && boards.includes(editor.selected)) setBoardId(editor.selected.id)
  const codes = boards.map(sketches.checked).join('\0')
  const mistakes = useMemo(() => codes.split('\0').map((code) => !!compile(code).problem), [codes])
  const stoppedBoard = boards.find(({ id }, index) => mistakes[index] || simulation.boards[id]?.problem)
  // With the code open, the mistake is already on the screen
  const codeStopped = !!stoppedBoard && !(codeOpen && stoppedBoard === board)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('textarea, input:not([type=radio]), .cm-editor')) return
      // event.code is the physical key, so shortcuts still work on a Thai keyboard layout
      const undoKey = (event.ctrlKey || event.metaKey) && event.code === 'KeyZ' && !event.shiftKey
      if (event.code === 'KeyS' && !event.repeat && !event.ctrlKey && !event.metaKey) simulation.toggle()
      else if (spawned) {
        if (event.code === 'KeyR' && !event.ctrlKey && !event.metaKey) placeSpawned(spawned.type, (spawned.rotation + 1) % 4)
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
        else if (event.code === 'KeyZ' || event.code === 'KeyY') editor.redo()
        else return
      } else if (event.code === 'KeyR') editor.rotateSelected()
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

  return (
    <div className={styles.layout}>
      <Canvas
        circuit={editor.circuit}
        spawned={spawned}
        simulation={simulation}
        selectedIds={editor.selectedIds}
        selectedPiece={editor.selectedPiece}
        viewport={viewport}
        wiring={wiring}
        wireColor={editor.wireColor}
        isTaken={editor.isTaken}
        onPress={editor.press}
        onSelect={editor.select}
        onSelectMany={editor.selectMany}
        onMove={editor.move}
        onMovePlug={editor.movePlug}
        onBend={(id, corners) => editor.changeWire(id, { corners })}
      />
      {!editor.circuit.parts.length && !spawned && (
        <div className={styles.empty}>
          <h2>{text.emptyTitle}</h2>
          <p>{listOpen ? text.emptyHint : text.emptyHintFolded}</p>
        </div>
      )}
      <div className={styles.toolbar}>
        <Toolbar
          canUndo={editor.canUndo}
          canRedo={editor.canRedo}
          zoom={viewport.view.zoom}
          theme={theme}
          running={simulation.running}
          onUndo={editor.undo}
          onRedo={editor.redo}
          onHome={() => viewport.showAll(editor.bounds(), listOpen, codeOpen)}
          onZoom={viewport.zoomBy}
          onToggleTheme={toggleTheme}
          onToggleRunning={simulation.toggle}
          codeOpen={codeOpen}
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
          <CodePanel
            boards={boards}
            board={board}
            sketches={sketches}
            running={simulation.running}
            state={board ? simulation.boards[board.id] : undefined}
            onChoose={editor.select}
            onAddBoard={() => addFromList('arduino-uno')}
          />
        </aside>
      )}
      {inspected && (
        <aside className={styles.inspector}>
          <Inspector
            part={inspected}
            onChange={editor.changeSetting}
            onRotate={editor.rotateSelected}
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
      {!wiring.draft && simulation.running && (simulation.hasShort || simulation.burntPart || codeStopped) && (
        <div className={styles.hint}>
          <SimulationWarning
            hasShort={simulation.hasShort}
            burntPart={simulation.burntPart}
            onReplace={simulation.replaceBurnt}
            onShowCode={() => {
              setCodeOpen(true)
              if (stoppedBoard) editor.select(stoppedBoard.id)
            }}
          />
        </div>
      )}
      {spawned && <SpawnedPart part={spawned} view={viewport.view} />}
    </div>
  )
}
