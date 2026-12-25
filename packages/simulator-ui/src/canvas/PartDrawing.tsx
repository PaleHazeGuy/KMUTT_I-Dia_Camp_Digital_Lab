import { layoutOf, type PartDefinition, type Settings } from '@digital-lab/parts'
import type { ComponentProps } from 'react'

interface Props extends ComponentProps<'svg'> {
  definition: PartDefinition
  settings: Settings
}

export function PartDrawing({ definition, settings, ...props }: Props) {
  const { drawing } = layoutOf(definition, settings)
  return (
    <svg
      viewBox={drawing.viewBox}
      data-component={drawing.component}
      {...definition.attributes?.(settings)}
      {...props}
      dangerouslySetInnerHTML={{ __html: drawing.body }}
    />
  )
}
