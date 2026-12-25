import { findPart } from '@digital-lab/parts'
import type { CircuitPart } from '@digital-lab/simulator'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { SegmentedControl } from '../components/SegmentedControl'
import { Slider } from '../components/Slider'
import { useLanguage, useText } from '../i18n'
import styles from './Inspector.module.css'

interface Props {
  part: CircuitPart
  onChange: (id: string, settings: CircuitPart['settings']) => void
  /** While a slider moves. */
  onTouch: (id: string, settings: CircuitPart['settings'] | null) => void
  onRotate: () => void
  onFlip: () => void
  onDelete: () => void
  /** Only while the code is closed. */
  onShowCode?: () => void
}

export function Inspector({ part, onChange, onTouch, onRotate, onFlip, onDelete, onShowCode }: Props) {
  const text = useText()
  const language = useLanguage()
  const definition = findPart(part.type)
  if (!definition) return null
  const { name, settings } = definition.text[language]
  return (
    <Panel title={name}>
      {definition.settings?.map((setting) => setting.slider ? (
        <Slider
          key={setting.key}
          label={settings?.[setting.key].label ?? setting.key}
          value={Number(part.settings[setting.key])}
          onSlide={(value) => onTouch(part.id, { [setting.key]: String(value) })}
          onDone={(value) => {
            onChange(part.id, { [setting.key]: String(value) })
            onTouch(part.id, null)
          }}
        />
      ) : (
        <SegmentedControl
          key={setting.key}
          label={settings?.[setting.key].label ?? setting.key}
          value={part.settings[setting.key]}
          options={setting.options.map((value) => ({
            value,
            label: settings?.[setting.key].options[value] ?? value,
          }))}
          onChange={(value) => onChange(part.id, { [setting.key]: value })}
        />
      ))}
      {definition.board && onShowCode && (
        <Button onClick={onShowCode}>
          <Icon name="code" />
          {text.showCode}
        </Button>
      )}
      <div className={styles.actions}>
        <Button title={`${text.rotate} (R)`} onClick={onRotate}>
          <Icon name="rotate" />
          {text.rotate}
        </Button>
        {definition.flips && (
          <Button title={`${text.flip} (F)`} onClick={onFlip}>
            <Icon name="flip" />
            {text.flip}
          </Button>
        )}
        <Button title={`${text.delete} (Delete)`} tone="danger" onClick={onDelete}>
          <Icon name="trash" />
          {text.delete}
        </Button>
      </div>
    </Panel>
  )
}
