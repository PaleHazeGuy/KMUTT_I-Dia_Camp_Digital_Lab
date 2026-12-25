import type { WireColor } from '@digital-lab/simulator'

export const WIRE_FILL: Record<WireColor, string> = {
  red: '#d63d40',
  black: '#26282b',
  green: '#2f9e58',
  blue: '#2b6fd6',
  yellow: '#efbd2a',
  orange: '#ea7a2a',
}

/** Dark side and lit side, so wires look round. */
export const WIRE_SHADE: Record<WireColor, string> = {
  red: '#8f2529',
  black: '#0f1011',
  green: '#1c6b3a',
  blue: '#1a4690',
  yellow: '#b07f0d',
  orange: '#a84e10',
}

export const WIRE_LIGHT: Record<WireColor, string> = {
  red: '#f07a78',
  black: '#6d7276',
  green: '#6ccb8e',
  blue: '#7aabf5',
  yellow: '#ffe28a',
  orange: '#ffb27a',
}
