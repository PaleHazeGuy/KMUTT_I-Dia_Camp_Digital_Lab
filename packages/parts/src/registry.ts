import { battery } from './battery'
import { led } from './led'
import { slideSwitch } from './slide-switch'
import type { PartDefinition, Settings } from './types'

// Add new parts here. This is also the order they show in the parts list.
export const PARTS: PartDefinition[] = [battery, slideSwitch, led]

export const findPart = (type: string) => PARTS.find((part) => part.type === type)

export const defaultSettings = (definition: PartDefinition): Settings =>
  Object.fromEntries((definition.settings ?? []).map((setting) => [setting.key, setting.default]))

export const electricsOf = (part: { type: string; settings: Settings }) =>
  findPart(part.type)?.electrics(part.settings) ?? []
