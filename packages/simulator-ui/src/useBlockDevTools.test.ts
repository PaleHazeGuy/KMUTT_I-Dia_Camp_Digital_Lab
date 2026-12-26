import { expect, test } from 'vitest'
import { opensDevTools } from './useBlockDevTools'

const press = (keys: string) => {
  const all = keys.split('+')
  return opensDevTools({ code: all.at(-1)!, ctrlKey: all.includes('Ctrl'), metaKey: all.includes('Cmd'), shiftKey: all.includes('Shift'), altKey: all.includes('Alt') })
}

test('blocks the shortcuts of the dev tools', () => {
  for (const keys of ['F12', 'Ctrl+Shift+KeyI', 'Ctrl+Shift+KeyJ', 'Ctrl+Shift+KeyC', 'Ctrl+Shift+KeyK', 'Ctrl+KeyU', 'Cmd+Alt+KeyI', 'Shift+F7']) expect(press(keys), keys).toBe(true)
})

test('leaves the shortcuts students need', () => {
  for (const keys of ['KeyI', 'Shift+KeyC', 'F5', 'Ctrl+KeyC', 'Ctrl+KeyV', 'Ctrl+Shift+KeyV', 'Ctrl+KeyZ', 'Ctrl+Shift+KeyZ', 'Ctrl+KeyS', 'Ctrl+Slash']) expect(press(keys), keys).toBe(false)
})
