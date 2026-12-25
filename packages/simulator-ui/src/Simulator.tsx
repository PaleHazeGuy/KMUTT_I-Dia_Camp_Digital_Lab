import { GRID } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { useEffect, useState } from 'react'
import { Canvas } from './canvas/Canvas'
import { useViewport } from './canvas/useViewport'
import { useText } from './i18n'
import { GroupInspector } from './inspector/GroupInspector'
import { Inspector } from './inspector/Inspector'
import { WireInspector } from './inspector/WireInspector'
import { Palette, type Spawn } from './palette/Palette'
import { SpawnedPart } from './palette/SpawnedPart'
import styles from './Simulator.module.css'
import './theme/theme.css'
import { useTheme } from './theme/useTheme'
import { Toolbar } from './toolbar/Toolbar'
import { createPart, useCircuitEditor } from './useCircuitEditor'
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
  const [running, setRunning] = useState(false)
  const toggleRunning = () => setRunning((old) => !old)
  const [spawned, setSpawned] = useState<CircuitPart | null>(null)

  const dragSpawned = ({ type, clientX, clientY }: Spawn) => {
    const part = createPart(type, viewport.toWorld(clientX, clientY))
    if (!spawned) {
      editor.select(null)
      wiring.cancel()
    }
    setSpawned(part && spawned ? { ...part, id: spawned.id } : part)
  }

  const dropSpawned = ({ clientX, clientY }: Spawn) => {
    // Letting go over a panel puts the part back
    if (spawned && viewport.ref.current?.contains(document.elementFromPoint(clientX, clientY))) editor.add(spawned)
    setSpawned(null)
  }

  const addFromList = (type: string) => {
    const part = createPart(type, viewport.worldCenter())
    if (part) editor.add(part)
  }

  const inspected = spawned ?? editor.selected

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('textarea, input:not([type=radio])')) return
      // event.code is the physical key, so shortcuts still work on a Thai keyboard layout
      const undoKey = (event.ctrlKey || event.metaKey) && event.code === 'KeyZ' && !event.shiftKey
      if (event.code === 'KeyS' && !event.repeat && !event.ctrlKey && !event.metaKey) toggleRunning()
      else if (wiring.draft) {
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
        running={running}
        selectedIds={editor.selectedIds}
        selectedPiece={editor.selectedPiece}
        viewport={viewport}
        wiring={wiring}
        wireColor={editor.wireColor}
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
          <p>{text.emptyHint}</p>
        </div>
      )}
      <div className={styles.toolbar}>
        <Toolbar
          canUndo={editor.canUndo}
          canRedo={editor.canRedo}
          zoom={viewport.view.zoom}
          theme={theme}
          running={running}
          onUndo={editor.undo}
          onRedo={editor.redo}
          onHome={() => viewport.showAll(editor.bounds())}
          onZoom={viewport.zoomBy}
          onToggleTheme={toggleTheme}
          onToggleRunning={toggleRunning}
        />
      </div>
      <aside className={styles.palette}>
        <Palette
          onAdd={addFromList}
          onDrag={dragSpawned}
          onDrop={dropSpawned}
          onCancel={() => setSpawned(null)}
        />
      </aside>
      {inspected && (
        <aside className={styles.inspector}>
          <Inspector
            part={inspected}
            onChange={editor.changeSetting}
            onRotate={editor.rotateSelected}
            onDelete={editor.removeSelected}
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
      {spawned && <SpawnedPart part={spawned} view={viewport.view} />}
    </div>
  )
}
