import type { Slide } from '@digital-lab/shared'
import { SlideView } from '@digital-lab/slides'
import { useEffect } from 'react'
import { loadDesign, loadFile } from './classroom'
import styles from './SlideScreen.module.css'
import { useText } from './text'

export function SlideScreen({ lesson, slide: number }: { lesson: Slide[]; slide: number }) {
  const text = useText()
  // The lesson can get shorter while the class is on a later slide
  const index = Math.min(number, lesson.length - 1)
  const slide = lesson[index]!
  const next = lesson[index + 1]?.picture

  // So the next picture is already there when the staff go on
  useEffect(() => {
    if (next)
      loadFile(next).then(
        (address) => (new Image().src = address),
        () => {},
      )
  }, [next])

  return (
    <main className={styles.screen}>
      <SlideView key={slide.design ?? index} slide={slide} label={text.slide(index + 1, lesson.length)} load={loadFile} loadDesign={loadDesign} missing={text.fileMissing} loading={text.loading} />
    </main>
  )
}
