import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { useText } from '../i18n'
import styles from './Inspector.module.css'

interface Props {
  count: number
  onRotate: () => void
  onDelete: () => void
}

export function GroupInspector({ count, onRotate, onDelete }: Props) {
  const text = useText()
  return (
    <Panel title={text.selectedCount(count)}>
      <div className={styles.actions}>
        <Button title={`${text.rotate} (R)`} onClick={onRotate}>
          <Icon name="rotate" />
          {text.rotate}
        </Button>
        <Button title={`${text.delete} (Delete)`} tone="danger" onClick={onDelete}>
          <Icon name="trash" />
          {text.delete}
        </Button>
      </div>
    </Panel>
  )
}
