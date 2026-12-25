import type { PinStates } from '@digital-lab/simulator'
import { arduinoUno } from './arduino-uno'
import { battery } from './battery'
import { breadboard } from './breadboard'
import { led } from './led'
import { potentiometer } from './potentiometer'
import { pushButton } from './push-button'
import { resistor } from './resistor'
import { rgbLed } from './rgb-led'
import { slideSwitch } from './slide-switch'
import type { PartDefinition, Settings } from './types'

// Add new parts here. This is also the order they show in the parts list.
export const PARTS: PartDefinition[] = [battery, arduinoUno, breadboard, led, rgbLed, potentiometer, pushButton, resistor, slideSwitch]

export const findPart = (type: string) => PARTS.find((part) => part.type === type)

export const defaultSettings = (definition: PartDefinition): Settings =>
  Object.fromEntries((definition.settings ?? []).map((setting) => [setting.key, setting.default]))

export const electricsOf = (part: { type: string; settings: Settings }, pins?: PinStates) =>
  findPart(part.type)?.electrics(part.settings, pins) ?? []
