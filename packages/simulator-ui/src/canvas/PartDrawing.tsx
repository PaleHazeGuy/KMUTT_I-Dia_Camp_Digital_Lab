import { layoutOf, type PartDefinition, type Settings } from '@digital-lab/parts'
import type { ComponentProps } from 'react'

interface Props extends ComponentProps<'svg'> {
  definition: PartDefinition
  settings: Settings
}

export function PartDrawing({ definition, settings, ...props }: Props) {
  const { drawing, flipped } = layoutOf(definition, settings)
  const [left, , width] = drawing.viewBox.split(/[\s,]+/).map(Number)
  const mirrored = `<g transform="matrix(-1 0 0 1 ${2 * left + width} 0)">${drawing.body}</g>`
  return (
    <svg
      viewBox={drawing.viewBox}
      data-component={drawing.component}
      {...definition.attributes?.(settings)}
      {...props}
      dangerouslySetInnerHTML={{ __html: flipped ? mirrored : drawing.body }}
    />
  )
}
