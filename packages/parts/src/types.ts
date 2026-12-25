import type { Language } from '@digital-lab/shared'
import type { Element, PinStates, WireColor } from '@digital-lab/simulator'

export type Settings = Record<string, string>

export interface Setting {
  key: string
  options: string[]
  default: string
  /** The options are percentages, picked with a slider. */
  slider?: boolean
}

export interface PartText {
  name: string
  /** Other words people may search for. */
  alsoCalled?: string
  /** By pin id: its name and one short line on what it does. */
  pins: Record<string, { name: string; about: string }>
  /** By setting key, with a label for each option. A slider has no labels. */
  settings?: Record<string, { label: string; options: Record<string, string> }>
  /** For boards: the code a new one starts with. */
  sketch?: string
}

export interface PartDefinition {
  type: string
  text: Record<Language, PartText>
  /** Each one matches a data-terminal in the SVG. The first pin is the one that sits on the grid. */
  pins: string[]
  /** male = legs or leads, female = holes. Wires get the opposite plug, so the two fit together. */
  contact: 'male' | 'female'
  /** Color a new wire gets when it starts or ends at this pin. */
  wireColors?: Partial<Record<string, WireColor>>
  /** Canvas units per SVG unit. Breadboard holes are 16 canvas units apart. */
  scale: number
  svg: (settings: Settings) => string
  settings?: Setting[]
  /** Can be mirrored, so its legs trade places. */
  flips?: boolean
  /** How the part behaves in a circuit. `pins` is what the code does, for a board that is running. */
  electrics: (settings: Settings, pins?: PinStates) => Element[]
  /** For parts that run Arduino code. Voltages are measured from the ground pin. */
  board?: { ground: string; power: string }
  /** With more amps than this it burns out. For something that gives power, it is a short circuit and it blows up. */
  limit?: { amps: number; then: 'burns' | 'shorts' }
  /** The settings after clicking the part while the simulation runs, like flipping a switch. */
  press?: (settings: Settings) => Settings
  /** Added to the settings for as long as the part is held down while the simulation runs. The place to press has `data-touch` in the SVG. */
  hold?: Settings
  /** A knob to turn with the mouse while the simulation runs. `setting` is a slider, `sweep` is in degrees. Its middle is the middle of `data-touch`. */
  knob?: { setting: string; sweep: number }
  /** CSS variables for the SVG, from the amps going through the part and what the code does. `into` is the amps going in at each pin. */
  live?: (current: number, pins?: PinStates, into?: Record<string, number>) => Record<`--${string}`, string>
  /** Attributes for the <svg> tag, so the drawing can react to settings. */
  attributes?: (settings: Settings) => Record<string, string>
}
