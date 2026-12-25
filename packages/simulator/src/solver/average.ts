import type { Currents } from './solve'

/** Averages currents over time. The weights add up to 1, and all of them are of the same circuit. */
export function average(moments: { weight: number; currents: Currents }[]): Currents {
  const [first] = moments
  if (moments.length === 1) return first.currents
  const mix = (pick: (currents: Currents) => Record<string, number>) =>
    Object.fromEntries(
      Object.keys(pick(first.currents)).map((id) => [id, moments.reduce((sum, { weight, currents }) => sum + weight * (pick(currents)[id] ?? 0), 0)]),
    )
  return {
    groups: first.currents.groups,
    parts: mix(({ parts }) => parts),
    wires: mix(({ wires }) => wires),
    volts: Object.fromEntries(Object.keys(first.currents.volts).map((id) => [id, mix(({ volts }) => volts[id] ?? {})])),
    strips: first.currents.strips.map((strip, index) => ({
      ...strip,
      amps: moments.reduce((sum, { weight, currents }) => sum + weight * currents.strips[index].amps, 0),
    })),
  }
}
