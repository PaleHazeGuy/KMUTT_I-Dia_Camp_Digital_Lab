import { useState } from 'react'

/** The size of a panel in pixels. The browser remembers it. */
export function useSize(name: string, normal: number) {
  const key = `digital-lab-${name}`
  const [size, setSize] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || normal
    } catch {
      return normal
    }
  })
  const resize = (next: number) => {
    setSize(next)
    try {
      localStorage.setItem(key, String(next))
    } catch {
      // The browser does not allow saving. It still works until the page is closed
    }
  }
  return [size, resize] as const
}
