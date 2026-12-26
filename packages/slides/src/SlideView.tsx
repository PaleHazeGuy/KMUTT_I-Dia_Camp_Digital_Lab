import type { Slide } from '@digital-lab/shared'
import { useEffect, useState } from 'react'
import type { Design } from './design'
import { DesignView } from './DesignView'
import styles from './SlideView.module.css'

interface Props {
  slide: Slide
  label: string
  /** Gives the address of a picture or video. */
  load: (file: string) => Promise<string>
  loadDesign: (file: string) => Promise<Design>
  /** Shown when a picture or video does not load. */
  missing: string
  /** Shown while a Canva design loads, which can take a moment. */
  loading: string
  /** Videos and Canva designs don't play. */
  still?: boolean
}

/** One slide, as big as fits in the box around it. Students and the lesson editor both use it, so they always look the same. */
export function SlideView({ slide, label, load, loadDesign, missing, loading, still = false }: Props) {
  const { title, text, points, picture, video } = slide
  const file = video ?? picture
  if (slide.design)
    return (
      <div className={styles.frame}>
        <article className={styles.slide} aria-label={label}>
          <DesignView key={slide.design} file={slide.design} step={slide.step ?? 0} loadDesign={loadDesign} missing={missing} loading={loading} still={still} />
        </article>
      </div>
    )
  return (
    <div className={styles.frame}>
      <article className={styles.slide} aria-label={label}>
        {(title || text || points) && (
          <div className={file ? styles.words : `${styles.words} ${styles.alone}`}>
            {title && <h1>{title}</h1>}
            {text && <p>{text}</p>}
            {points && (
              <ul>
                {points.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {file && <Media key={file} file={file} isVideo={!!video} name={title ?? ''} load={load} missing={missing} still={still} />}
      </article>
    </div>
  )
}

function Media({ file, isVideo, name, load, missing, still }: { file: string; isVideo: boolean; name: string } & Pick<Props, 'load' | 'missing' | 'still'>) {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let gone = false
    load(file).then(
      (address) => {
        if (gone) return
        setSrc(address)
        setFailed(false)
      },
      () => gone || setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [file, load, attempt])

  // The internet can come back
  useEffect(() => {
    if (!failed) return
    const timer = setTimeout(() => setAttempt((attempt) => attempt + 1), 5000)
    return () => clearTimeout(timer)
  }, [failed, attempt])

  const onError = () => setFailed(true)
  if (failed) return <p className={styles.failed}>{missing}</p>
  if (!src) return <div className={styles.media} />
  // Muted, or browsers don't start it and a whole room plays the sound at once
  return isVideo ? (
    <video className={styles.media} src={src} aria-label={name} autoPlay={!still} muted loop playsInline onError={onError} />
  ) : (
    <img className={styles.media} src={src} alt={name} draggable={false} onError={onError} />
  )
}
