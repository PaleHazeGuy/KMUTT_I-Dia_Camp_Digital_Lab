import { UploadError } from './problem'

/** The part of a Web Serial port that is used here. Another app can bring its own. */
export interface BoardPort {
  readable: ReadableStream<Uint8Array> | null
  writable: WritableStream<Uint8Array> | null
  open: (options: { baudRate: number; bufferSize?: number }) => Promise<void>
  close: () => Promise<void>
  setSignals: (signals: { dataTerminalReady: boolean; requestToSend: boolean }) => Promise<void>
  getInfo: () => { usbVendorId?: number }
}

interface Serial extends EventTarget {
  getPorts: () => Promise<BoardPort[]>
  requestPort: (options: { filters: { usbVendorId: number }[] }) => Promise<BoardPort>
}

/** Arduino (two companies), and the USB chips on copies: CH340, FTDI and CP210x. */
const VENDORS = [0x2341, 0x2a03, 0x1a86, 0x0403, 0x10c4]

export const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

const getSerial = () => (navigator as { serial?: Serial }).serial

/** Boards that are plugged in and were picked before. The browser doesn't tell about any others. */
export const pluggedBoards = async (): Promise<BoardPort[]> =>
  ((await getSerial()?.getPorts()) ?? []).filter((port) => VENDORS.includes(port.getInfo().usbVendorId ?? 0))

/** Calls back when a board that was picked before is plugged in or out. Returns how to stop. */
export function watchBoards(onChange: () => void) {
  const serial = getSerial()
  serial?.addEventListener('connect', onChange)
  serial?.addEventListener('disconnect', onChange)
  return () => {
    serial?.removeEventListener('connect', onChange)
    serial?.removeEventListener('disconnect', onChange)
  }
}

/** The boards that are plugged in. If there are none, the browser asks, which only works right after a click. */
export async function findBoards(): Promise<BoardPort[]> {
  const serial = getSerial()
  if (!serial) throw new UploadError('noWebSerial')
  const known = await pluggedBoards()
  if (known.length) return known
  try {
    return [await serial.requestPort({ filters: VENDORS.map((usbVendorId) => ({ usbVendorId })) })]
  } catch {
    throw new UploadError('noneChosen')
  }
}

/** An open connection to a board. */
export class Link {
  private received: number[] = []
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  private closing = false
  private readonly reading: Promise<void>
  private readonly port: BoardPort
  /** Gets everything the board sends. Without it, `take` does. */
  private readonly onData?: (bytes: Uint8Array) => void
  lost = false

  private constructor(port: BoardPort, onData?: (bytes: Uint8Array) => void, onLost?: () => void) {
    this.port = port
    this.onData = onData
    this.reading = this.read().then(() => {
      if (this.closing) return
      this.lost = true
      onLost?.()
    })
  }

  static async open(port: BoardPort, baudRate: number, onData?: (bytes: Uint8Array) => void, onLost?: () => void) {
    // Right after plugging in, the system itself can still be looking at the board
    for (let tries = 1; ; tries++) {
      try {
        await port.open({ baudRate, bufferSize: 4096 })
        return new Link(port, onData, onLost)
      } catch {
        if (tries === 4) throw new UploadError('portBusy')
        await wait(300)
      }
    }
  }

  private async read() {
    // After noise on the line the browser gives a new stream. When the cable is out there is none
    while (this.port.readable && !this.closing) {
      this.reader = this.port.readable.getReader()
      try {
        for (;;) {
          const { value, done } = await this.reader.read()
          if (done) break
          if (this.onData) this.onData(value)
          else this.received.push(...value)
        }
      } catch {
        await wait(10)
      } finally {
        this.reader.releaseLock()
      }
    }
  }

  /** Restarts the board, like its reset button. */
  async reset() {
    await this.port.setSignals({ dataTerminalReady: false, requestToSend: false })
    await wait(250)
    await this.port.setSignals({ dataTerminalReady: true, requestToSend: true })
    await wait(50)
  }

  async send(bytes: number[] | Uint8Array) {
    if (this.lost || !this.port.writable) throw new UploadError('unplugged')
    const writer = this.port.writable.getWriter()
    try {
      await writer.write(Uint8Array.from(bytes))
    } catch {
      throw new UploadError('unplugged')
    } finally {
      writer.releaseLock()
    }
  }

  /** The next bytes from the board, or null when they don't come in time. */
  async take(count: number, timeout: number): Promise<number[] | null> {
    const end = performance.now() + timeout
    while (this.received.length < count) {
      if (this.lost) throw new UploadError('unplugged')
      if (performance.now() > end) return null
      await wait(1)
    }
    return this.received.splice(0, count)
  }

  forget() {
    this.received = []
  }

  async close() {
    this.closing = true
    await this.reader?.cancel().catch(() => {})
    await this.reading
    await this.port.close().catch(() => {})
  }
}

/** Restarts the board and passes on everything it prints. */
export async function listen(port: BoardPort, baudRate: number, onText: (text: string) => void, onLost: () => void): Promise<Link> {
  const decoder = new TextDecoder()
  let restarted = false
  const link = await Link.open(port, baudRate, (bytes) => restarted && onText(decoder.decode(bytes, { stream: true })), onLost)
  await link.reset().catch(() => {})
  restarted = true
  return link
}
