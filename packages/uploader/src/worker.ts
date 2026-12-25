import { firstMistake, toCpp } from './sketch'

export type Answer = { id: number } & ({ hex: string } | { mistake: { message: string; line?: number } } | { failed: string })

type Files = Record<string, Uint8Array<ArrayBuffer>>

/** A compiler program that Emscripten turned into WebAssembly. */
interface Tool {
  FS: { mkdirTree: (path: string) => void; writeFile: (path: string, data: Uint8Array) => void; readFile: (path: string) => Uint8Array<ArrayBuffer> }
  callMain: (args: string[]) => number
}

/** Unpacks the file that `vite.ts` makes: a list of names and places, then all the bytes. */
async function unpack(url: string): Promise<Files> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  const bytes = await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const listLength = new DataView(bytes).getUint32(0)
  const list: [string, number][] = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, listLength)))
  let at = 4 + listLength
  return Object.fromEntries(
    list.map(([name, length]) => {
      const file = new Uint8Array(bytes, at, length)
      at += length
      return [name, file]
    }),
  )
}

let toolchain: Promise<Files> | null = null

/** Runs one program on its own little disk and gives back the file it writes. */
async function run(files: Files, name: string, args: string[], input: Files, output: string) {
  const messages: string[] = []
  const script = URL.createObjectURL(new Blob([files[`tools/${name}.mjs`]], { type: 'text/javascript' }))
  try {
    const { default: create } = (await import(/* @vite-ignore */ script)) as { default: (options: object) => Promise<Tool> }
    const wasm = URL.createObjectURL(new Blob([files[`tools/${name}.wasm`]], { type: 'application/wasm' }))
    const tool = await create({
      noInitialRun: true,
      locateFile: () => wasm,
      print: () => {},
      printErr: (line: string) => messages.push(line),
    })
    URL.revokeObjectURL(wasm)
    for (const [path, data] of Object.entries(input)) {
      tool.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')) || '/')
      tool.FS.writeFile(path, data)
    }
    let failed = false
    try {
      failed = tool.callMain(args) > 0
    } catch (error) {
      // Emscripten ends a program by throwing its exit code
      failed = (error as { status?: number }).status !== 0
    }
    const mistake = firstMistake(messages)
    if (mistake) return { mistake }
    if (failed) throw new Error(`${name}: ${messages.slice(-5).join('\n')}`)
    return { file: tool.FS.readFile(output) }
  } finally {
    URL.revokeObjectURL(script)
  }
}

async function build(code: string, url: string) {
  toolchain ??= unpack(url)
  // Try again next time when the download failed
  const files = await toolchain.catch((error) => {
    toolchain = null
    throw error
  })
  const inside = (folder: string) => Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith(folder)).map(([path, data]) => [path.slice(folder.length - 1), data]))

  // The same options as the Arduino IDE uses for an Uno
  const compiled = await run(
    files,
    'cc1plus',
    [
      '-quiet', '-w', '-imultilib', 'avr5', '-mmcu=avr5', '-mn-flash=1', '-mno-skip-bug',
      '-D__AVR_ATmega328P__', '-D__AVR_DEVICE_NAME__=atmega328p', '-DF_CPU=16000000L', '-DARDUINO=10819', '-DARDUINO_AVR_UNO', '-DARDUINO_ARCH_AVR',
      '-isystem', '/sysroot/gcc/include', '-isystem', '/sysroot/avr/include',
      '-I', '/arduino/core', '-I', '/arduino/variant', '-I', '/libraries/Servo/src',
      '-Os', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-fno-threadsafe-statics', '-fno-rtti', '-ffunction-sections', '-fdata-sections',
      '/sketch.cpp', '-o', '/sketch.s',
    ],
    { ...inside('headers/'), '/sketch.cpp': new TextEncoder().encode(toCpp(code)) },
    '/sketch.s',
  )
  if (!compiled.file) return compiled
  const assembled = await run(files, 'avr-as', ['-mmcu=atmega328p', '-o', '/sketch.o', '/sketch.s'], { '/sketch.s': compiled.file }, '/sketch.o')
  if (!assembled.file) return assembled

  const parts = inside('link/')
  // These two take over a timer, so they only come along when they are used
  if (!/\btone\s*\(/i.test(code)) delete parts['/objects/core_Tone.o']
  if (!/\bServo\b/.test(code)) delete parts['/objects/lib_Servo.o']
  const linked = await run(
    files,
    'avr-ld',
    [
      // The memory for variables starts at 0x100 on this chip
      '-m', 'avr5', '-Tdata=0x800100', '--gc-sections', '-o', '/sketch.elf', '/libs/crtatmega328p.o', '/sketch.o',
      ...Object.keys(parts).filter((path) => path.startsWith('/objects/')),
      '-L/libs', '-lm', '-lc', '-lgcc',
    ],
    { ...parts, '/sketch.o': assembled.file },
    '/sketch.elf',
  )
  if (!linked.file) return linked
  const hex = await run(files, 'avr-objcopy', ['-O', 'ihex', '-R', '.eeprom', '/sketch.elf', '/sketch.hex'], { '/sketch.elf': linked.file }, '/sketch.hex')
  return hex.file ? { hex: new TextDecoder().decode(hex.file) } : hex
}

self.onmessage = async ({ data: { id, code, toolchain } }: MessageEvent<{ id: number; code: string; toolchain: string }>) => {
  const answer = await build(code, toolchain).catch((error: Error) => ({ failed: error.message }))
  self.postMessage({ id, ...answer })
}
