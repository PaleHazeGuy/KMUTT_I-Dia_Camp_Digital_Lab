const LIMIT = 100

export interface History<T> {
  past: T[]
  present: T
  future: T[]
}

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] })

export function record<T>(history: History<T>, next: T): History<T> {
  if (next === history.present) return history
  return { past: [...history.past, history.present].slice(-LIMIT), present: next, future: [] }
}

export function undo<T>(history: History<T>): History<T> {
  const { past, present, future } = history
  if (!past.length) return history
  return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] }
}

export function redo<T>(history: History<T>): History<T> {
  const { past, present, future } = history
  if (!future.length) return history
  return { past: [...past, present], present: future[0], future: future.slice(1) }
}
