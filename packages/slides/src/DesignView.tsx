import { useEffect, useRef, useState } from 'react'
import type { Design } from './design'
import { openPlayer } from './player'
import styles from './SlideView.module.css'

interface Props {
  file: string
  step: number
  loadDesign: (file: string) => Promise<Design>
  missing: string
  loading: string
  still: boolean
}

/** One step of a Canva design. It stays when only the step changes, so the real transition plays. */
export function DesignView({ file, step, loadDesign, missing, loading, still }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [seen, setSeen] = useState(!still)
  const [design, setDesign] = useState<Design | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [page, setPage] = useState<Document | null>(null)
  const [player, setPlayer] = useState<ReturnType<typeof openPlayer> | null>(null)
  const last = useRef(-1)

  // A long list of small ones is too much work to draw at once
  useEffect(() => {
    if (seen) return
    const observer = new IntersectionObserver((entries) => entries.some(({ isIntersecting }) => isIntersecting) && setSeen(true))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [seen])

  useEffect(() => {
    if (!seen) return
    let gone = false
    let timer = 0
    loadDesign(file).then(
      (design) => {
        if (gone) return
        setDesign(design)
        setFailed(false)
      },
      () => {
        if (gone) return
        setFailed(true)
        // The internet can come back
        timer = window.setTimeout(() => setAttempt((attempt) => attempt + 1), 5000)
      },
    )
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [file, loadDesign, seen, attempt])

  useEffect(() => {
    if (!design || !page) return
    const player = openPlayer(page, design)
    const observer = new ResizeObserver(() => frame.current && player.fit(frame.current.clientWidth, frame.current.clientHeight))
    observer.observe(frame.current!)
    last.current = -1
    setPlayer(player)
    return () => {
      observer.disconnect()
      player.stop()
    }
  }, [design, page])

  useEffect(() => {
    if (!player) return
    // Going back shows the page as it was, like in Canva
    const back = step < last.current
    last.current = step
    player.show(step, !still && !back && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [player, step, still])

  return (
    <div ref={box} className={styles.design}>
      {design ? (
        // No scripts can run in here. It also keeps the styles of Canva away from ours
        <iframe ref={frame} sandbox="allow-same-origin" srcDoc="<!doctype html>" tabIndex={-1} title="" onLoad={() => setPage(frame.current!.contentDocument)} />
      ) : (
        <p className={styles.failed}>{failed ? missing : loading}</p>
      )}
    </div>
  )
}
