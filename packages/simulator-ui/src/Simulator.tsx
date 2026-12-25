import { GRID } from '@digital-lab/parts'
import { useEffect } from 'react'
import { Canvas } from './canvas/Canvas'
import { useViewport } from './canvas/useViewport'
import { useText } from './i18n'
import { Inspector } from './inspector/Inspector'
import { Palette } from './palette/Palette'
import styles from './Simulator.module.css'
import './theme/theme.css'
import { useTheme } from './theme/useTheme'
import { Toolbar } from './toolbar/Toolbar'
import { useCircuitEditor } from './useCircuitEditor'

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

export function Simulator() {
  const text = useText()
  const editor = useCircuitEditor()
  const viewport = useViewport()
  const { theme, toggleTheme } = useTheme()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('textarea, input:not([type=radio])')) return
      // event.code is the physical key, so shortcuts still work on a Thai keyboard layout
      if (event.ctrlKey || event.metaKey) {
        if (event.code === 'KeyZ') event.shiftKey ? editor.redo() : editor.undo()
        else if (event.code === 'KeyY') editor.redo()
        else return
      } else if (event.code === 'KeyR') editor.rotateSelected()
      else if (event.code === 'Delete' || event.code === 'Backspace') editor.removeSelected()
      else if (event.code === 'Escape') editor.select(null)
      else if (event.code in ARROWS && editor.selected && !(event.target instanceof HTMLInputElement)) {
        const [x, y] = ARROWS[event.code]
        editor.move(editor.selected.id, { x: editor.selected.x + x * GRID, y: editor.selected.y + y * GRID })
      }
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <div className={styles.layout}>
      <Canvas
        parts={editor.circuit.parts}
        selectedId={editor.selected?.id ?? null}
        viewport={viewport}
        onSelect={editor.select}
        onMove={editor.move}
        onDropPart={editor.add}
      />
      {!editor.circuit.parts.length && (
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
          onUndo={editor.undo}
          onRedo={editor.redo}
          onHome={() => viewport.showAll(editor.bounds())}
          onZoom={viewport.zoomBy}
          onToggleTheme={toggleTheme}
        />
      </div>
      <aside className={styles.palette}>
        <Palette onAdd={(type) => editor.add(type, viewport.worldCenter())} />
      </aside>
      {editor.selected && (
        <aside className={styles.inspector}>
          <Inspector
            part={editor.selected}
            onChange={editor.changeSetting}
            onRotate={editor.rotateSelected}
            onDelete={editor.removeSelected}
          />
        </aside>
      )}
    </div>
  )
}
