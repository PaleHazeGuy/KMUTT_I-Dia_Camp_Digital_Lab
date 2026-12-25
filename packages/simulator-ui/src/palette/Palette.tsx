import { defaultSettings, PARTS } from '@digital-lab/parts'
import { PartDrawing } from '../canvas/PartDrawing'
import { Panel } from '../components/Panel'
import { useLanguage, useText } from '../i18n'
import styles from './Palette.module.css'

export const DRAG_TYPE = 'application/x-digital-lab-part'

export function Palette({ onAdd }: { onAdd: (type: string) => void }) {
  const language = useLanguage()
  return (
    <Panel title={useText().parts}>
      {PARTS.map((part) => (
        <button
          key={part.type}
          type="button"
          className={styles.item}
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData(DRAG_TYPE, part.type)
            event.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => onAdd(part.type)}
        >
          <PartDrawing className={styles.drawing} definition={part} settings={defaultSettings(part)} aria-hidden />
          {part.text[language].name}
        </button>
      ))}
    </Panel>
  )
}
