import { WIRE_COLORS, type Wire, type WireColor } from '@digital-lab/simulator'
import { Button } from '../components/Button'
import { ColorPicker } from '../components/ColorPicker'
import { Icon } from '../components/Icon'
import { Panel } from '../components/Panel'
import { useText } from '../i18n'
import { WIRE_FILL } from '../wires/colors'
import type { WirePiece } from '../wires/WireView'

interface Props {
  wire: Wire
  onColor: (color: WireColor) => void
  piece: WirePiece | null
  onDeletePiece: () => void
  onDelete: () => void
}

export function WireInspector({ wire, piece, onColor, onDeletePiece, onDelete }: Props) {
  const text = useText()
  return (
    <Panel title={text.wire}>
      <ColorPicker
        label={text.wireColor}
        value={wire.color}
        options={WIRE_COLORS.map((color) => ({
          value: color,
          label: text.wireColors[color],
          fill: WIRE_FILL[color],
        }))}
        onChange={onColor}
      />
      {piece && wire.corners.length > 0 && (
        <Button title={`${text.delete} (Delete)`} onClick={onDeletePiece}>
          {piece.kind === 'corner' ? text.deleteBend : text.deleteSegment}
        </Button>
      )}
      <Button tone="danger" onClick={onDelete}>
        <Icon name="trash" />
        {text.deleteWire}
      </Button>
    </Panel>
  )
}
