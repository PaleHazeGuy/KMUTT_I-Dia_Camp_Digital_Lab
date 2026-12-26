import { Button, Icon, Panel } from '@digital-lab/simulator-ui'
import { SlideView } from '@digital-lab/slides'
import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { move, newSlide, toSlide, type DraftSlide } from './draft'
import styles from './LessonEditor.module.css'
import { IMPORTED, importFiles } from './importFiles'
import { writeLessonFile } from './lessonFile'
import { getDesign, loadDesign, loadFile, saveLesson, type Lesson } from './live'
import { shrinkPicture } from './picture'
import { text } from './text'

export interface Draft {
  /** The version of the lesson it was made from. */
  version: number
  name: string
  slides: DraftSlide[]
}

interface Props {
  lesson: Lesson
  inClass: boolean
  /** null while nothing is changed. */
  draft: Draft | null
  setDraft: (change: (draft: Draft | null) => Draft | null) => void
  onUse: () => void
  onBack: () => void
}

export function LessonEditor({ lesson, inClass, draft, setDraft, onUse, onBack }: Props) {
  const [undo, setUndo] = useState<{ label: string; draft: Draft; index: number } | null>(null)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const picturePicker = useRef<HTMLInputElement>(null)
  const slidePicker = useRef<HTMLInputElement>(null)

  const saved = useMemo(() => ({ version: lesson.version, name: lesson.name, slides: lesson.slides.map(newSlide) }), [lesson])
  const { name, slides } = draft ?? saved
  const index = Math.min(selected, slides.length - 1)
  const slide = slides[index]
  const outdated = !!draft && !busy && draft.version !== lesson.version

  // From the newest slides, because pictures take a moment to load
  const change = (edit: (slides: DraftSlide[]) => DraftSlide[]) => {
    setUndo(null)
    setDraft((draft) => ({ ...(draft ?? saved), slides: edit((draft ?? saved).slides) }))
  }
  const changeSlide = (key: string, fields: Partial<DraftSlide>) => change((slides) => slides.map((slide) => (slide.key === key ? { ...slide, ...fields } : slide)))
  const onField = (field: 'title' | 'text' | 'points' | 'video') => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => changeSlide(slide!.key, { [field]: event.target.value })

  const insert = (added: DraftSlide[]) => {
    if (!added.length) return
    change((slides) => slides.toSpliced(index + 1, 0, ...added))
    setSelected(index + 1)
  }

  const setPicture = async (file: File) => {
    const { key } = slide!
    setProblem('')
    try {
      changeSlide(key, { picture: await shrinkPicture(file), video: '' })
    } catch {
      setProblem(text.pictureFailed(file.name))
    }
  }

  const importSlides = async (files: File[]) => {
    setProblem('')
    setBusy(text.importing)
    const imported = await importFiles(files, (page, of) => setBusy(text.importingPage(page, of)))
    insert(imported.slides.map(newSlide))
    if (imported.failed.length) setProblem(text.importFailed(imported.failed.join(', ')))
    setBusy('')
  }

  const exportFile = async () => {
    setProblem('')
    try {
      const address = URL.createObjectURL(new Blob([await writeLessonFile(name, slides.map(toSlide), loadFile, getDesign)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = address
      link.download = `${name.replace(/[\\/:*?"<>|]/g, '-') || 'lesson'}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(address), 10_000)
    } catch {
      setProblem(text.exportFailed)
    }
  }

  const save = async () => {
    setBusy(text.saving)
    setProblem('')
    try {
      await saveLesson(lesson, name.trim() || text.newLesson, slides.map(toSlide))
      setDraft(() => null)
      setUndo(null)
    } catch (error) {
      setProblem(text.saveFailed(error))
    }
    setBusy('')
  }

  return (
    <main
      className={styles.editor}
      inert={!!busy}
      onPaste={(event) => {
        const picture = [...event.clipboardData.files].find(({ type }) => type.startsWith('image/'))
        if (!slide || slide.design || !picture) return
        event.preventDefault()
        setPicture(picture)
      }}
    >
      <div className={styles.bar}>
        <Button tone="plain" onClick={onBack}>
          {text.back}
        </Button>
        <input
          className={styles.name}
          aria-label={text.lessonName}
          value={name}
          maxLength={80}
          onChange={({ target }) => {
            setUndo(null)
            setDraft((draft) => ({ ...(draft ?? saved), name: target.value }))
          }}
        />
        <span role="status">{busy || (outdated ? text.outdated : draft ? text.notSaved : inClass ? text.savedInClass : text.saved)}</span>
        {undo && (
          <Button
            onClick={() => {
              setDraft(() => undo.draft)
              setSelected(undo.index)
              setUndo(null)
            }}
          >
            <Icon name="undo" />
            {undo.label}
          </Button>
        )}
        {!inClass && <Button onClick={onUse}>{text.useInClass}</Button>}
        <Button title={text.exportHint} disabled={!slides.length} onClick={exportFile}>
          <Icon name="save" />
          {text.export}
        </Button>
        {draft && (
          <Button
            onClick={() => {
              setUndo({ label: text.undoDiscard, draft, index })
              setDraft(() => null)
            }}
          >
            {outdated ? text.useTheirs : text.discard}
          </Button>
        )}
        {outdated ? (
          <Button tone="action" onClick={() => setDraft(() => ({ ...draft, version: lesson.version }))}>
            {text.keepMine}
          </Button>
        ) : (
          <Button tone="action" disabled={!draft} onClick={save}>
            {text.save}
          </Button>
        )}
      </div>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}

      <Panel title={text.slides}>
        <ol className={styles.list}>
          {slides.map((item, number) => (
            <li key={item.key}>
              <button type="button" className={styles.thumb} aria-current={number === index || undefined} aria-label={`${number + 1}. ${item.title || text.untitled}`} onClick={() => setSelected(number)}>
                <span>{number + 1}</span>
                <div className={styles.small} aria-hidden>
                  <SlideView slide={toSlide(item)} label="" load={loadFile} loadDesign={loadDesign} missing="" loading={text.loading} still />
                </div>
              </button>
            </li>
          ))}
        </ol>
        {!slides.length && <p className={styles.quiet}>{text.noSlides}</p>}
        <Button onClick={() => insert([newSlide()])}>
          <Icon name="plus" />
          {text.addSlide}
        </Button>
        <Button title={text.importHint} onClick={() => slidePicker.current!.click()}>
          <Icon name="open" />
          {text.importSlides}
        </Button>
        <input
          ref={slidePicker}
          type="file"
          accept={IMPORTED}
          multiple
          hidden
          onChange={({ target }) => {
            const files = [...target.files!]
            target.value = ''
            if (files.length) importSlides(files)
          }}
        />
        <small className={styles.quiet}>{text.importHint}</small>
      </Panel>

      {slide && (
        <>
          <section
            className={styles.stage}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const [file] = event.dataTransfer.files
              if (file && !slide.design) setPicture(file)
            }}
          >
            <div className={styles.preview}>
              <SlideView key={slide.design || slide.key} slide={toSlide(slide)} label={text.slide(index + 1, slides.length)} load={loadFile} loadDesign={loadDesign} missing={text.fileMissing} loading={text.loading} />
            </div>
            <div className={styles.actions}>
              <Button
                disabled={index === 0}
                onClick={() => {
                  change((slides) => move(slides, index, index - 1))
                  setSelected(index - 1)
                }}
              >
                <Icon name="up" />
                {text.moveUp}
              </Button>
              <Button
                disabled={index === slides.length - 1}
                onClick={() => {
                  change((slides) => move(slides, index, index + 1))
                  setSelected(index + 1)
                }}
              >
                <Icon name="down" />
                {text.moveDown}
              </Button>
              <Button onClick={() => insert([{ ...slide, key: crypto.randomUUID() }])}>
                <Icon name="copy" />
                {text.duplicate}
              </Button>
              <Button
                tone="danger"
                onClick={() => {
                  change((slides) => slides.toSpliced(index, 1))
                  setUndo({ label: text.undoDelete, draft: draft ?? saved, index })
                }}
              >
                <Icon name="trash" />
                {text.deleteSlide}
              </Button>
            </div>
          </section>

          <Panel title={text.slide(index + 1, slides.length)}>
            {slide.design ? (
              <p className={styles.quiet}>{text.designHint}</p>
            ) : (
              <>
                <label className={styles.field}>
                  {text.fieldTitle}
                  <input value={slide.title} maxLength={120} onChange={onField('title')} />
                </label>
                <label className={styles.field}>
                  {text.fieldText}
                  <textarea rows={3} value={slide.text} maxLength={600} onChange={onField('text')} />
                </label>
                <label className={styles.field}>
                  {text.fieldPoints}
                  <textarea rows={4} value={slide.points} maxLength={1000} onChange={onField('points')} />
                  <small>{text.pointsHint}</small>
                </label>
                <div className={styles.field}>
                  {text.fieldPicture}
                  <div className={styles.actions}>
                    <Button onClick={() => picturePicker.current!.click()}>{slide.picture ? text.changePicture : text.choosePicture}</Button>
                    {slide.picture && <Button onClick={() => changeSlide(slide.key, { picture: '' })}>{text.removePicture}</Button>}
                  </div>
                  <small>{text.pictureHint}</small>
                  <input
                    ref={picturePicker}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={({ target }) => {
                      const [file] = target.files!
                      target.value = ''
                      if (file) setPicture(file)
                    }}
                  />
                </div>
                <label className={styles.field}>
                  {text.fieldVideo}
                  <input value={slide.video} maxLength={500} placeholder="https://…" onChange={onField('video')} />
                  <small>{text.videoHint}</small>
                </label>
              </>
            )}
          </Panel>
        </>
      )}
    </main>
  )
}
