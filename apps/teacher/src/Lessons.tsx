import { Button, Icon } from '@digital-lab/simulator-ui'
import { SlideView } from '@digital-lab/slides'
import { useEffect, useRef, useState } from 'react'
import { IMPORTED, importFiles } from './importFiles'
import { LessonEditor, type Draft } from './LessonEditor'
import styles from './Lessons.module.css'
import { changeClass, createLesson, deleteLesson, loadDesign, loadFile } from './live'
import { text } from './text'
import type { Room } from './useClass'

export function Lessons({ room: { state, lessons, lessonsRefused, send } }: { room: Room }) {
  const [openId, setOpenId] = useState('')
  // Kept here, so going back to the list does not lose them
  const [drafts, setDrafts] = useState<Record<string, Draft | null>>({})
  const [deleting, setDeleting] = useState('')
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  const notSaved = !!lessons?.some(({ id }) => drafts[id])
  useEffect(() => {
    if (!notSaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [notSaved])

  if (lessonsRefused || !lessons || !state) return <p className={styles.quiet}>{lessonsRefused ? text.lessonsRefused : text.loading}</p>

  const use = (lessonId: string) => send(changeClass({ lessonId, slide: 0 }))
  const open = lessons.find(({ id }) => id === openId)
  if (open)
    return (
      <LessonEditor
        key={open.id}
        lesson={open}
        inClass={open.id === state.lessonId}
        draft={drafts[open.id] ?? null}
        setDraft={(change) => setDrafts((drafts) => ({ ...drafts, [open.id]: change(drafts[open.id] ?? null) }))}
        onUse={() => use(open.id)}
        onBack={() => setOpenId('')}
      />
    )

  const create = async (name: string, slides: Parameters<typeof createLesson>[1]) => {
    setBusy(text.saving)
    try {
      const id = await createLesson(name, slides)
      if (!lessons.some(({ id }) => id === state.lessonId)) use(id)
      return id
    } catch (error) {
      setProblem(text.saveFailed(error))
    }
  }

  const importLesson = async (files: File[]) => {
    setBusy(text.importing)
    const { name, slides, failed } = await importFiles(files, (page, of) => setBusy(text.importingPage(page, of)))
    if (failed.length) setProblem(text.importFailed(failed.join(', ')))
    const id = slides.length ? await create(name || text.newLesson, slides) : ''
    // Stays here to show what went wrong
    if (id && !failed.length) setOpenId(id)
  }

  const start = (work: Promise<void>) => {
    setProblem('')
    setDeleting('')
    work.finally(() => setBusy(''))
  }

  return (
    <main className={styles.lessons} inert={!!busy}>
      <div className={styles.bar}>
        <Button tone="action" onClick={() => start(create(text.newLesson, []).then((id) => setOpenId(id ?? '')))}>
          <Icon name="plus" />
          {text.newLesson}
        </Button>
        <Button onClick={() => picker.current!.click()}>
          <Icon name="open" />
          {text.importLesson}
        </Button>
        <input
          ref={picker}
          type="file"
          accept={IMPORTED}
          multiple
          hidden
          onChange={({ target }) => {
            const files = [...target.files!]
            target.value = ''
            if (files.length) start(importLesson(files))
          }}
        />
        <span role="status">{busy || text.importHint}</span>
      </div>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {!lessons.length && <p className={styles.quiet}>{text.noLessons}</p>}
      <ul className={styles.grid}>
        {lessons.map((lesson) => {
          const inClass = lesson.id === state.lessonId
          const { id, name, slides } = lesson
          return (
            <li key={id} className={styles.card}>
              <button type="button" className={styles.open} onClick={() => setOpenId(id)}>
                <div className={styles.cover} aria-hidden>
                  <SlideView slide={slides[0] ?? {}} label="" load={loadFile} loadDesign={loadDesign} missing="" loading={text.loading} still />
                </div>
                <strong>{name}</strong>
                <small>
                  {text.slideCount(slides.length)}
                  {drafts[id] && ` · ${text.hasDraft}`}
                </small>
              </button>
              <div className={styles.actions}>
                {deleting === id ? (
                  <>
                    <Button
                      tone="danger"
                      onClick={() => {
                        setDeleting('')
                        send(deleteLesson(lesson))
                      }}
                    >
                      {text.deleteForever}
                    </Button>
                    <Button onClick={() => setDeleting('')}>{text.cancel}</Button>
                  </>
                ) : inClass ? (
                  <span className={styles.used}>{text.usedInClass}</span>
                ) : (
                  <>
                    <Button onClick={() => use(id)}>{text.useInClass}</Button>
                    <Button tone="danger" aria-label={text.deleteLesson(name)} title={text.deleteLesson(name)} onClick={() => setDeleting(id)}>
                      <Icon name="trash" />
                    </Button>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
