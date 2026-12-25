import { readHex } from './hex'
import { Link, type BoardPort } from './link'
import { UploadError } from './problem'

// The language of the program that waits for uploads on every Uno (STK500 version 1)
const END = 0x20
const IN_SYNC = 0x14
const OK = 0x10
const GET_SYNC = 0x30
const START = 0x50
const LEAVE = 0x51
const SET_ADDRESS = 0x55
const WRITE_PAGE = 0x64
const READ_PAGE = 0x74
const READ_SIGNATURE = 0x75
const FLASH = 0x46

const PAGE = 128
/** The rest of the 32 KB is the program that receives uploads. */
export const UNO_FLASH = 32_256
/** ATmega328P and ATmega328. */
const CHIPS = ['1e950f', '1e9514']
/** An Uno uses the fast one. Some old copies use the other. */
const SPEEDS = [115_200, 115_200, 57_600, 115_200]

async function command(link: Link, bytes: number[], replyLength = 0): Promise<number[]> {
  await link.send([...bytes, END])
  const reply = await link.take(replyLength + 2, 1000)
  if (!reply || reply[0] !== IN_SYNC || reply.at(-1) !== OK) throw new UploadError('noAnswer')
  return reply.slice(1, -1)
}

/**
 * Right after a reset the board listens for about a second. But first it blinks for a third of a second,
 * and it only remembers 3 bytes meanwhile, so saying hello again too soon confuses it.
 */
async function sayHello(link: Link) {
  await link.reset()
  for (let tries = 0; tries < 2; tries++) {
    // What the old program was still printing
    link.forget()
    await link.send([GET_SYNC, END])
    const end = performance.now() + 500
    let before = 0
    while (performance.now() < end) {
      const [byte] = (await link.take(1, end - performance.now())) ?? []
      if (before === IN_SYNC && byte === OK) return true
      before = byte ?? 0
    }
  }
  return false
}

/** Puts a program on the board and checks that it arrived. `onProgress` goes from 0 to 1. */
export async function flash(port: BoardPort, hex: string, onProgress: (done: number) => void) {
  const image = readHex(hex)
  if (image.length > UNO_FLASH) throw new UploadError('tooBig')
  const pages = Array.from({ length: Math.ceil(image.length / PAGE) }, (_, index) => {
    const page = new Uint8Array(PAGE).fill(0xff)
    page.set(image.subarray(index * PAGE, (index + 1) * PAGE))
    return [...page]
  })

  for (const speed of SPEEDS) {
    const link = await Link.open(port, speed)
    try {
      if (!(await sayHello(link))) continue
      const chip = await command(link, [READ_SIGNATURE], 3)
      if (!CHIPS.includes(chip.map((byte) => byte.toString(16).padStart(2, '0')).join(''))) throw new UploadError('wrongChip')
      await command(link, [START])
      const goTo = (index: number) => {
        // Addresses count in words of two bytes
        const address = (index * PAGE) / 2
        return command(link, [SET_ADDRESS, address & 0xff, address >> 8])
      }
      for (const [index, page] of pages.entries()) {
        await goTo(index)
        await command(link, [WRITE_PAGE, 0, PAGE, FLASH, ...page])
        onProgress((index + 1) / pages.length / 2)
      }
      for (const [index, page] of pages.entries()) {
        await goTo(index)
        const written = await command(link, [READ_PAGE, 0, PAGE, FLASH], PAGE)
        if (written.some((byte, at) => byte !== page[at])) throw new UploadError('badWrite')
        onProgress(0.5 + (index + 1) / pages.length / 2)
      }
      await command(link, [LEAVE])
      return
    } finally {
      await link.close()
    }
  }
  throw new UploadError('noAnswer')
}
