import { COLUMNS, HOLES, LETTERS, RAILS } from './holes'

const STEP = 16
const WIDTH = (COLUMNS + 2) * STEP
const HEIGHT = 312
const x = (column: number) => (column + 0.5) * STEP
const y = (row: number) => row * STEP + 20

// The print reads upright when the board stands on its short side, like a real one
const label = (text: string | number, left: number, top: number) =>
  `<text transform="translate(${left} ${top}) rotate(-90)">${text}</text>`

const holes = HOLES.map(
  ({ id, column, row }) =>
    `<rect x="${x(column) - 3.5}" y="${y(row) - 3.5}" width="7" height="7" rx="1" data-terminal="${id}" />`,
).join('')

const rails = RAILS.map(({ row, sign }) => {
  const line = y(row) + (row % 16 ? 10 : -10)
  const color = sign === '+' ? '#e23a30' : '#1a5fb0'
  return `<path d="M${x(1) - 4} ${line}H${x(COLUMNS) - 12}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" />
    <g fill="${color}" font-size="17" font-weight="600">${label(sign, 12, y(row))}${label(sign, WIDTH - 12, y(row))}</g>`
}).join('')

const letters = LETTERS.map(([letter, row]) => label(letter, 11, y(row)) + label(letter, WIDTH - 11, y(row))).join('')
const numbers = Array.from({ length: COLUMNS }, (_, index) => index + 1)
  .map((column) => label(column, x(column), y(2) + 2) + label(column, x(column), y(15) - 2))
  .join('')

export const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" data-component="breadboard">
  <defs>
    <linearGradient id="breadboard-body" x2="0" y2="1">
      <stop stop-color="#f6f7f4" />
      <stop offset="1" stop-color="#e2e6e1" />
    </linearGradient>
    <linearGradient id="breadboard-groove" x2="0" y2="1">
      <stop stop-color="#a9b5b2" />
      <stop offset="0.3" stop-color="#ccd5d1" />
      <stop offset="1" stop-color="#e9ede8" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="${WIDTH - 2}" height="${HEIGHT - 2}" rx="7" fill="url(#breadboard-body)" stroke="#a3b1ad" stroke-width="1.4" />
  <path d="M2 ${y(2) - 5}H${WIDTH - 2}M2 ${y(15) + 5}H${WIDTH - 2}" stroke="#c3cdc9" stroke-width="1.2" />
  <rect x="2" y="${y(8.5) - 9}" width="${WIDTH - 4}" height="18" fill="url(#breadboard-groove)" />
  <g text-anchor="middle" dominant-baseline="central" font-family="Inter Variable, Arial, sans-serif">
    ${rails}
    <g fill="#1f2223">
      <g font-size="13" font-weight="500">${letters}</g>
      <g font-size="9.5" font-weight="550">${numbers}</g>
    </g>
  </g>
  <g fill="#46565c" stroke="#c0cbc7" stroke-width="1.4">${holes}</g>
</svg>`
