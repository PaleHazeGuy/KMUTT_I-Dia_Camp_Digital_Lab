import { useEffect, useState } from 'react'
import { useText } from '../i18n'
import { ContextMenu, type MenuItem } from './ContextMenu'
import { Legend } from './Legend'
import styles from './TextMenu.module.css'

/** The text that was right-clicked, and what can be done with it. */
interface Clicked {
  x: number
  y: number
  selected: string
  focus: () => void
  selectAll: () => void
  /** Puts this in place of what is selected. Not there for text that can only be read. */
  write?: (text: string) => void
}

const SELECTABLE = 'input:not([type=radio], [type=range]), textarea, .cm-content, pre, code'

async function look(target: Element, x: number, y: number): Promise<Clicked | null> {
  const field = target.closest<HTMLElement>(SELECTABLE)
  if (!field) return null

  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    return {
      x,
      y,
      selected: field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0),
      focus: () => field.focus(),
      selectAll: () => field.select(),
      // Old, but the only way that keeps Ctrl+Z working in a field
      write: (text) => document.execCommand(text ? 'insertText' : 'delete', false, text),
    }
  }

  if (field.matches('.cm-content')) {
    // Already loaded, together with the editor
    const { EditorView } = await import('@codemirror/view')
    const view = EditorView.findFromDOM(field)
    if (!view) return null
    const { state } = view
    return {
      x,
      y,
      selected: state.sliceDoc(state.selection.main.from, state.selection.main.to),
      focus: () => view.focus(),
      selectAll: () => view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } }),
      write: (text) => view.dispatch(view.state.replaceSelection(text), { userEvent: text ? 'input.paste' : 'delete.cut', scrollIntoView: true }),
    }
  }

  const selection = getSelection()!
  return {
    x,
    y,
    selected: selection.containsNode(field, true) ? selection.toString() : '',
    focus: () => {},
    selectAll: () => selection.selectAllChildren(field),
  }
}

/** Our own right-click menu for text, in place of the one of the browser. An app needs it once. */
export function TextMenu() {
  const text = useText()
  const [clicked, setClicked] = useState<Clicked | null>(null)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault()
      look(event.target as Element, event.clientX, event.clientY).then(setClicked)
    }
    window.addEventListener('contextmenu', onContextMenu)
    return () => window.removeEventListener('contextmenu', onContextMenu)
  }, [])

  useEffect(() => {
    if (!blocked) return
    const timer = setTimeout(() => setBlocked(false), 6000)
    return () => clearTimeout(timer)
  }, [blocked])

  const groups = ({ selected, focus, selectAll, write }: Clicked): MenuItem[][] => {
    const allowed = async (action: Promise<void>) => {
      try {
        await action
        setBlocked(false)
      } catch {
        setBlocked(true)
      }
    }
    const copy = () => navigator.clipboard.writeText(selected)
    const paste = async () => {
      const pasted = await navigator.clipboard.readText()
      focus()
      if (pasted) write?.(pasted)
    }
    const edit = !!write
    const none = !selected
    return [
      [
        ...(edit ? [{ label: text.cut, icon: 'cut', keys: 'Ctrl+X', disabled: none, onChoose: () => allowed(copy().then(() => (focus(), write(''))))} as const] : []),
        { label: text.copy, icon: 'copy', keys: 'Ctrl+C', disabled: none, onChoose: () => allowed(copy().then(focus)) },
        ...(edit
          ? ([
              { label: text.paste, icon: 'paste', keys: 'Ctrl+V', onChoose: () => allowed(paste()) },
              { label: text.delete, icon: 'trash', keys: 'Del', disabled: none, onChoose: () => (focus(), write('')) },
            ] as const)
          : []),
      ],
      [{ label: text.selectAll, icon: 'selectAll', keys: 'Ctrl+A', onChoose: () => (focus(), selectAll()) }],
    ]
  }

  return (
    <>
      {clicked && (
        <ContextMenu
          key={`${clicked.x} ${clicked.y}`}
          label={text.menu}
          at={clicked}
          groups={groups(clicked)}
          onClose={() => {
            clicked.focus()
            setClicked(null)
          }}
        />
      )}
      {blocked && (
        <div className={styles.blocked}>
          <Legend>{text.clipboardBlocked}</Legend>
        </div>
      )}
    </>
  )
}
