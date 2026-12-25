import type { Finding } from '@digital-lab/parts'
import { baudOf, findBoards, flash, Link, listen, pluggedBoards, toHex, UploadError, watchBoards, type BoardPort } from '@digital-lab/uploader'
import { useEffect, useRef, useState } from 'react'

const MAX_PRINTED = 5000
/** How long the good news stays. */
const DONE_TIME = 6000

type Status =
  | { step: 'choosing' | 'preparing' | 'done' }
  | { step: 'sending'; progress: number }
  | { step: 'failed'; error: UploadError }
  /** The safety check found something, so nothing was sent. */
  | { step: 'blocked'; finding: Finding }

/** Puts code on a real Arduino and reads what it prints. */
export function useUpload() {
  const [status, setStatus] = useState<Status | null>(null)
  /** null when no real board is connected. */
  const [printed, setPrinted] = useState<string | null>(null)
  const listening = useRef<Link | null>(null)
  const busy = !!status && !['failed', 'done', 'blocked'].includes(status.step)

  useEffect(() => {
    if (status?.step !== 'done') return
    const timer = setTimeout(() => setStatus(null), DONE_TIME)
    return () => clearTimeout(timer)
  }, [status])

  useEffect(() => () => void listening.current?.close(), [])

  /** A real board is plugged in, and the browser lets us use it. */
  const [plugged, setPlugged] = useState(false)
  useEffect(() => {
    const look = () => void pluggedBoards().then((boards) => setPlugged(boards.length > 0))
    look()
    return watchBoards(look)
  }, [])

  const fail = (error: unknown) =>
    setStatus({ step: 'failed', error: error instanceof UploadError ? error : new UploadError('noAnswer', String(error)) })

  /** Tries every board that is plugged in, so nobody has to know what a COM port is. */
  const send = async (ports: BoardPort[], hex: string) => {
    for (const [index, port] of ports.entries()) {
      try {
        await flash(port, hex, (progress) => setStatus({ step: 'sending', progress }))
        return port
      } catch (error) {
        const tryNext = error instanceof UploadError && ['noAnswer', 'portBusy', 'wrongChip'].includes(error.code)
        if (!tryNext || index === ports.length - 1) throw error
      }
    }
    throw new UploadError('noAnswer')
  }

  return {
    status,
    busy,
    plugged,
    printed,
    clear: () => setPrinted((old) => old && ''),
    dismiss: () => setStatus(null),
    block: (finding: Finding) => setStatus({ step: 'blocked', finding }),
    unblock: () => setStatus((old) => (old?.step === 'blocked' ? null : old)),
    /** The browser only lets a page use a board after someone picked it once. */
    async connect() {
      if (busy) return
      setStatus({ step: 'choosing' })
      try {
        await findBoards()
        setPlugged(true)
        setStatus(null)
      } catch (error) {
        fail(error)
      }
    },
    async upload(code: string) {
      if (busy) return
      setStatus({ step: 'choosing' })
      try {
        const ports = await findBoards()
        setStatus({ step: 'preparing' })
        const hex = await toHex(code)
        await listening.current?.close()
        listening.current = null
        setStatus({ step: 'sending', progress: 0 })
        const port = await send(ports, hex)
        setPrinted('')
        listening.current = await listen(
          port,
          baudOf(code),
          (text) => setPrinted((old) => ((old ?? '') + text.replaceAll('\r', '')).slice(-MAX_PRINTED)),
          () => setPrinted(null),
        )
        setStatus({ step: 'done' })
      } catch (error) {
        console.warn('Upload failed:', error)
        if (!listening.current) setPrinted(null)
        fail(error)
      }
    },
  }
}

export type Upload = ReturnType<typeof useUpload>
