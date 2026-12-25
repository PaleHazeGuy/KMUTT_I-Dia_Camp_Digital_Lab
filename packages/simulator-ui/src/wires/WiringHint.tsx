import { Button } from '../components/Button'
import { Legend } from '../components/Legend'
import { useText } from '../i18n'

export function WiringHint({ pinTaken, onCancel }: { pinTaken?: boolean; onCancel: () => void }) {
  const text = useText()
  return (
    <Legend>
      {pinTaken ? text.pinTaken : text.wiringHint}
      <Button title={`${text.cancel} (Esc)`} onClick={onCancel}>
        {text.cancel}
      </Button>
    </Legend>
  )
}
