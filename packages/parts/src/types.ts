import type { Language } from '@digital-lab/shared'

export type Settings = Record<string, string>

export interface Setting {
  key: string
  options: string[]
  default: string
}

export interface PartText {
  name: string
  /** By pin id. */
  pins: Record<string, string>
  /** By setting key, with a label for each option. */
  settings?: Record<string, { label: string; options: Record<string, string> }>
}

export interface PartDefinition {
  type: string
  text: Record<Language, PartText>
  /** Each one matches a data-terminal in the SVG. The first pin is the one that sits on the grid. */
  pins: string[]
  /** Canvas units per SVG unit. Breadboard holes are 16 canvas units apart. */
  scale: number
  svg: (settings: Settings) => string
  settings?: Setting[]
  /** Attributes for the <svg> tag, so the drawing can react to settings. */
  attributes?: (settings: Settings) => Record<string, string>
}
