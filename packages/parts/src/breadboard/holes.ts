export const COLUMNS = 30

export interface Hole {
  id: string
  /** In steps of one hole, from the top left. */
  column: number
  row: number
  /** Holes with the same strip are joined inside the board. */
  strip: string
}

/** Rows of the board. The gap in the middle keeps the two halves apart. */
export const LETTERS = Object.entries({ j: 3, i: 4, h: 5, g: 6, f: 7, e: 10, d: 11, c: 12, b: 13, a: 14 })
export const RAILS = [
  { name: 'top-negative', row: 0, sign: '−' },
  { name: 'top-positive', row: 1, sign: '+' },
  { name: 'bottom-negative', row: 16, sign: '−' },
  { name: 'bottom-positive', row: 17, sign: '+' },
]

/** Rails come in groups of five, with one hole left out in between. */
const RAIL_COLUMNS = Array.from({ length: COLUMNS - 1 }, (_, index) => index + 1).filter((column) => column % 6)

export const HOLES: Hole[] = [
  ...RAILS.flatMap(({ name, row }) =>
    RAIL_COLUMNS.map((column, index) => ({ id: `${name}-${index + 1}`, column, row, strip: name })),
  ),
  ...LETTERS.flatMap(([letter, row]) =>
    Array.from({ length: COLUMNS }, (_, index) => ({
      id: `${letter}${index + 1}`,
      column: index + 1,
      row,
      strip: `${row > 8 ? 'a–e' : 'f–j'} ${index + 1}`,
    })),
  ),
]

export const STRIPS = [...new Set(HOLES.map(({ strip }) => strip))].map((name) =>
  HOLES.filter(({ strip }) => strip === name).map(({ id }) => id),
)
