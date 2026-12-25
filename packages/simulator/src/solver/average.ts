import type { Currents } from './solve'

/** Averages currents over time. The weights add up to 1, and all of them are of the same circuit. */
export function average(moments: { weight: number; currents: Currents }[]): Currents {
  const [first] = moments
  if (moments.length === 1) return first.currents
  const mix = (pick: (currents: Currents) => Record<string, number>) =>
    Object.fromEntries(
      Object.keys(pick(first.currents)).map((id) => [id, moments.reduce((sum, { weight, currents }) => sum + weight * (pick(currents)[id] ?? 0), 0)]),
    )
  const mixPins = (pick: (currents: Currents) => Record<string, Record<string, number>>) =>
    Object.fromEntries(Object.keys(pick(first.currents)).map((id) => [id, mix((currents) => pick(currents)[id] ?? {})]))
  return {
    groups: first.currents.groups,
    parts: mix(({ parts }) => parts),
    wires: mix(({ wires }) => wires),
    into: mixPins(({ into }) => into),
    volts: mixPins(({ volts }) => volts),
    strips: first.currents.strips.map((strip, index) => ({
      ...strip,
      amps: moments.reduce((sum, { weight, currents }) => sum + weight * currents.strips[index].amps, 0),
    })),
  }
}
