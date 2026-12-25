/** Reads an Intel HEX file into the bytes for the flash memory. Gaps are 0xFF, like empty flash. */
export function readHex(hex: string): Uint8Array {
  const blocks = hex.split(/\r?\n/).flatMap((line) => {
    // 00 is data. An Uno is too small to need the other kinds
    if (line[0] !== ':' || line.slice(7, 9) !== '00') return []
    const bytes = line.slice(9, 9 + parseInt(line.slice(1, 3), 16) * 2).match(/../g) ?? []
    return [{ at: parseInt(line.slice(3, 7), 16), bytes: bytes.map((byte) => parseInt(byte, 16)) }]
  })
  const image = new Uint8Array(Math.max(0, ...blocks.map(({ at, bytes }) => at + bytes.length))).fill(0xff)
  for (const { at, bytes } of blocks) image.set(bytes, at)
  return image
}
