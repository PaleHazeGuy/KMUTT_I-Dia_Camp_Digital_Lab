import { useEffect } from 'react'

/** event.code is the physical key, so this also works on a Thai keyboard layout. */
export function opensDevTools({ code, ctrlKey, metaKey, shiftKey, altKey }: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>) {
  if (code === 'F12') return true
  // The debugger, styles, performance and storage of Firefox
  if (shiftKey && ['F5', 'F7', 'F8', 'F9'].includes(code)) return true
  if (!ctrlKey && !metaKey) return false
  // Elements, console, picker, and in Firefox console, network, phone view
  if (shiftKey || (metaKey && altKey)) return ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyE', 'KeyM', 'KeyU'].includes(code)
  return code === 'KeyU'
}

/** Only the shortcuts. The menu of the browser can still open them, so camp PCs also need the policy in installer/README.md */
export function useBlockDevTools(on = true) {
  useEffect(() => {
    if (!on) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (!opensDevTools(event)) return
      event.preventDefault()
      event.stopPropagation()
    }
    // The debugger of Firefox, but also Redo. So only after our own Redo had its turn
    const afterRedo = (event: KeyboardEvent) => {
      if (event.code === 'KeyZ' && event.shiftKey && (event.ctrlKey || event.metaKey)) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keydown', afterRedo)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keydown', afterRedo)
    }
  }, [on])
}
