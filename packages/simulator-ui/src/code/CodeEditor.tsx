import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, insertCompletionText, nextSnippetField, snippet, startCompletion, type Completion, type CompletionSource } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { cpp } from '@codemirror/lang-cpp'
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting, syntaxTree } from '@codemirror/language'
import { lintGutter, setDiagnostics } from '@codemirror/lint'
import { EditorState, Prec } from '@codemirror/state'
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, tooltips } from '@codemirror/view'
import { FUNCTIONS, SERIAL, type Problem } from '@digital-lab/simulator'
import { tags } from '@lezer/highlight'
import { useEffect, useRef } from 'react'
import { useText } from '../i18n'
import type { UiText } from '../i18n/en'

interface Props {
  code: string
  problem: Problem | null
  /** Changes when the cursor should go to the problem. */
  jump: number
  onChange: (code: string) => void
}

const colors = HighlightStyle.define([
  { tag: [tags.comment, tags.meta], color: 'var(--code-comment)' },
  { tag: [tags.keyword, tags.typeName, tags.standard(tags.typeName), tags.modifier], color: 'var(--code-keyword)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--code-function)' },
  { tag: [tags.number, tags.bool], color: 'var(--code-number)' },
  { tag: [tags.string, tags.character], color: 'var(--code-text)' },
])

const look = EditorView.theme({
  // Not on '&' alone, because the box around the popups has that too and would make the page scroll
  '&.cm-editor': { height: '100%' },
  '&': { fontSize: '0.875rem', color: 'var(--text)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-code)', fontVariantLigatures: 'none', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--text)', padding: '10px 0' },
  '.cm-cursor': { borderLeft: '2px solid var(--accent)' },
  // Not see-through, because the code slides under it
  '.cm-gutters': { border: '0', backgroundColor: 'var(--code-background)', color: 'var(--muted)' },
  '.cm-gutter-lint': { width: '1.1em' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--code-line)' },
  '& .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
    backgroundColor: 'var(--code-selection)',
  },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--code-selection)' },
  '.cm-tooltip': {
    border: '0',
    borderRadius: 'var(--radius)',
    backgroundColor: 'var(--surface)',
    color: 'var(--text)',
    boxShadow: 'var(--shadow)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': { borderRadius: 'var(--radius)', fontFamily: 'var(--font-code)', fontVariantLigatures: 'none' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '4px 10px' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--action)', color: '#fff' },
  '.cm-completionDetail': { marginLeft: '0', color: 'var(--muted)', fontStyle: 'normal' },
  'li[aria-selected] .cm-completionDetail': { color: 'inherit' },
  '.cm-value .cm-completionDetail': { marginLeft: '1.5em', fontFamily: 'var(--font)' },
  '.cm-snippetField': { borderRadius: '4px', backgroundColor: 'var(--code-selection)' },
  '.cm-completionInfo': { width: '240px', margin: '0 6px', padding: '8px 12px', fontFamily: 'var(--font)' },
  '.cm-diagnostic': { padding: '8px 12px', fontFamily: 'var(--font)' },
})

/** Picking it writes the whole call, with a blank for every argument. Tab goes to the next one. */
function suggestCall(label: string, { args, about }: UiText['functions'][string]): Completion {
  const blanks = args.replace(/\w+/g, '${$&}').replace('""', '"${}"')
  const returns = (FUNCTIONS[label] ?? SERIAL[label.replace('Serial.', '')]).returns
  return {
    label,
    detail: `(${args})`,
    info: about,
    type: 'function',
    apply(view, completion, from, to) {
      const next = view.state.sliceDoc(to, view.state.doc.lineAt(to).to).trimStart()
      const call = next.startsWith('(') ? label : `${label}(${blanks})`
      // Only for calls that stand on their own line
      const end = returns === 'void' && !next ? ';' : ''
      snippet(call + end + '${}')(view, completion, from, to)
    },
  }
}

/** Typing a closing `"`, `)` or `;` that is already there steps over it. */
const stepOver = EditorView.inputHandler.of((view, from, to, typed) => {
  if (from !== to || !['"', ')', ';'].includes(typed) || view.state.sliceDoc(to, to + 1) !== typed) return false
  const line = view.state.doc.lineAt(from).text
  const count = (symbol: string) => line.split(symbol).length - 1
  // Unless this line still needs one more
  if (typed === '"' && (count('"') % 2 || view.state.sliceDoc(from - 1, from) === '\\')) return false
  if (typed === ')' && count('(') > count(')')) return false
  view.dispatch({ selection: { anchor: from + 1 }, userEvent: 'input.type' })
  return true
})

/** The argument the cursor is in, when there are good values for it. */
function argumentAt(state: EditorState, text: UiText) {
  const { from, to, head, empty } = state.selection.main
  const start = empty ? head - /\w*$/.exec(state.doc.lineAt(head).text.slice(0, head - state.doc.lineAt(head).from))![0].length : from
  const before = state.sliceDoc(state.doc.lineAt(start).from, start)
  let depth = 0
  let index = 0
  for (let at = before.length - 1; at >= 0; at--) {
    if (before[at] === ')') depth++
    else if (before[at] === ',' && !depth) index++
    else if (before[at] === '(' && depth-- === 0) {
      const call = text.functions[/[\w.]*$/.exec(before.slice(0, at))![0]]
      const name = call?.args.split(', ')[index]
      const choices = name && call.choices?.[name]
      // Something like `9 + ` is not empty any more
      if (!choices || !/[(,]\s*$/.test(before)) return null
      const typed = state.sliceDoc(start, to)
      return { from: start, choices, typed, blank: typed === name }
    }
  }
  return null
}

const suggestions =
  (text: UiText): CompletionSource =>
  (context) => {
    if (/Comment|String/.test(syntaxTree(context.state).resolveInner(context.pos, -1).name)) return null
    const argument = argumentAt(context.state, text)
    const choices = Object.entries(argument?.choices ?? {}).map(([label, detail]): Completion => ({
      label,
      detail,
      type: 'value',
      boost: 50,
      apply(view, _, from, to) {
        view.dispatch(insertCompletionText(view.state, label, from, to))
        nextSnippetField(view)
      },
    }))
    if (argument && (argument.blank || !argument.typed)) return { from: argument.from, options: choices, filter: false }
    const word = context.matchBefore(/[\w.]+/)
    if (!word || (word.from === word.to && !context.explicit)) return null
    // Someone who types 10 does not want 1000
    if (/^\d/.test(word.text)) return null
    return {
      from: word.from,
      validFor: /^[\w.]*$/,
      options: [
        ...choices,
        // Alone on a line it is a new variable. Anywhere else, like in `String(5)`, it is only the word
        /^\s*\w+\s*$/.test(context.state.doc.lineAt(context.pos).text)
          ? {
              label: 'String',
              detail: ` ${text.newString.name} = ""`,
              info: text.newString.about,
              type: 'keyword',
              apply: snippet(`String \${${text.newString.name}} = "\${}";\${}`),
            }
          : { label: 'String', type: 'keyword' },
        ...Object.entries(text.functions).map(([label, call]) => suggestCall(label, call)),
        ...['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'true', 'false'].filter((label) => !argument || !(label in argument.choices)).map((label) => ({ label, type: 'constant' })),
        ...['int', 'long', 'float', 'bool', 'char', 'byte', 'void', 'const', 'if', 'else', 'for', 'while', 'return'].map((label) => ({ label, type: 'keyword' })),
      ],
    }
  }

/** Loaded only when the code panel opens, because CodeMirror is big. */
export default function CodeEditor({ code, problem, jump, onChange }: Props) {
  const text = useText()
  const place = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView>(null)
  const latest = useRef({ code, problem, onChange })
  useEffect(() => {
    latest.current = { code, problem, onChange }
  })

  useEffect(() => {
    const editor = new EditorView({
      parent: place.current!,
      state: EditorState.create({
        doc: latest.current.code,
        extensions: [
          lineNumbers(),
          lintGutter(),
          history(),
          drawSelection(),
          indentUnit.of('  '),
          indentOnInput(),
          bracketMatching(),
          stepOver,
          closeBrackets(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          // On top of everything, or the panel would cut them off
          tooltips({ parent: document.body }),
          autocompletion({ override: [suggestions(text)], icons: false, optionClass: ({ type }) => (type === 'value' ? 'cm-value' : '') }),
          cpp(),
          syntaxHighlighting(colors),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          // Before the Tab that goes to the next blank
          Prec.highest(keymap.of([{ key: 'Tab', run: acceptCompletion }])),
          EditorView.contentAttributes.of({ 'aria-label': text.code }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latest.current.onChange(update.state.doc.toString())
            // A blank is selected now, so show what could go there
            if ((update.docChanged || update.selectionSet) && !update.state.selection.main.empty && argumentAt(update.state, text)?.blank)
              setTimeout(() => startCompletion(update.view))
          }),
          look,
        ],
      }),
    })
    view.current = editor
    return () => editor.destroy()
  }, [text])

  useEffect(() => {
    const { state } = view.current!
    const message = problem && text.problems[problem.code](problem.name ?? '', problem.hint)
    const { length } = state.doc
    view.current!.dispatch(
      setDiagnostics(state, problem && message ? [{ from: Math.min(problem.from, length), to: Math.min(problem.to, length), severity: 'error', message }] : []),
    )
  }, [problem, text])

  useEffect(() => {
    const { problem } = latest.current
    if (!jump || !problem) return
    const at = Math.min(problem.to, view.current!.state.doc.length)
    view.current!.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'center' }) })
    view.current!.focus()
  }, [jump])

  return <div ref={place} style={{ height: '100%' }} />
}
