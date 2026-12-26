import { lessonFile, type Slide } from '@digital-lab/shared'
import { useEffect, useState } from 'react'
import { FOLDER, lesson } from './lesson'
import styles from './SlideScreen.module.css'
import { useText } from './text'

export function SlideScreen({ number }: { number: number }) {
  const text = useText()
  // The staff can be on a slide this PC does not have
  const slide: Slide = lesson[number] ?? {}

  // So the next picture is already there when the staff go on
  useEffect(() => {
    const next = lesson[number + 1]?.picture
    if (next) new Image().src = lessonFile(FOLDER, next)
  }, [number])

  const { title, picture, video } = slide
  const hasWords = !!(title || slide.text || slide.points)
  const file = video ?? picture
  return (
    <main className={styles.screen}>
      <article key={number} className={styles.slide} aria-label={text.slide(number + 1, lesson.length)}>
        {hasWords && (
          <div className={file ? styles.words : `${styles.words} ${styles.alone}`}>
            {title && <h1>{title}</h1>}
            {slide.text && <p>{slide.text}</p>}
            {slide.points && (
              <ul>
                {slide.points.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {file && <Media key={file} src={lessonFile(FOLDER, file)} isVideo={!!video} name={title ?? ''} />}
      </article>
    </main>
  )
}

function Media({ src, isVideo, name }: { src: string; isVideo: boolean; name: string }) {
  const text = useText()
  const [failed, setFailed] = useState(false)
  const onError = () => setFailed(true)
  if (failed) return <p className={styles.failed}>{text.fileMissing}</p>
  // Muted, or browsers don't start it and a whole room plays the sound at once
  return isVideo ? (
    <video className={styles.media} src={src} aria-label={name} autoPlay muted loop playsInline onError={onError} />
  ) : (
    <img className={styles.media} src={src} alt={name} draggable={false} onError={onError} />
  )
}
