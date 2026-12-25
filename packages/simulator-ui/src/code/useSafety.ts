import { useState } from 'react'

const KEY = 'digital-lab-safety'

/** Whether the circuit is checked before an upload. On, until someone turns it off in this browser. */
export function useSafety() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== 'off'
    } catch {
      return true
    }
  })
  const change = (next: boolean) => {
    setOn(next)
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off')
    } catch {
      // The browser does not allow saving. It still works until the page is closed
    }
  }
  return [on, change] as const
}
