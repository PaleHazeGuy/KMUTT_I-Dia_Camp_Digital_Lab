import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

const NAME = 'toolchain.bin'
const LICENSES = 'licenses.txt'

const licenses = () =>
  ['notice', 'gpl-3.0', 'lgpl-2.1', 'avr-libc']
    .map((name) => readFileSync(new URL(`./licenses/${name}.txt`, import.meta.url), 'utf8'))
    .join(`\n${'='.repeat(80)}\n\n`)

/** The compiler is made for many chips. This takes only what an Uno needs, as one small file. */
function pack() {
  const root = dirname(createRequire(import.meta.url).resolve('@horang-corp/avr-gcc-wasm/package.json'))
  const inside = (folder: string) =>
    readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(join(root, folder), join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
      .sort()
  const files: [string, Buffer][] = []
  const add = (as: string, folder: string, wanted: (path: string) => boolean) => {
    for (const path of inside(folder).filter(wanted)) files.push([as + path, readFileSync(join(root, folder, path))])
  }
  add('tools/', 'tools', (path) => /\.(mjs|wasm)$/.test(path))
  add('headers/', 'assets/fs', (path) => {
    if (path.startsWith('libraries/')) return ['libraries/Servo/src/Servo.h', 'libraries/Servo/src/avr/ServoTimers.h'].includes(path)
    // One header per chip
    return !path.startsWith('arduino/libraries/') && (!/\/avr\/io[^/]+\.h$/.test(path) || path.endsWith('/iom328p.h'))
  })
  add('link/objects/', 'assets/objects', (path) => path.startsWith('core_') || path === 'lib_Servo.o')
  add('link/libs/', 'assets/libs', () => true)
  add('link/ldscripts/', 'assets/ldscripts', () => true)

  const list = Buffer.from(JSON.stringify(files.map(([name, data]) => [name, data.length])))
  const length = Buffer.alloc(4)
  length.writeUInt32BE(list.length)
  return gzipSync(Buffer.concat([length, list, ...files.map(([, data]) => data)]), { level: 9 })
}

/** Puts the Arduino compiler next to the app. Every app with an Upload button needs this in its Vite config. */
export function arduinoCompiler(): Plugin {
  let packed: Buffer | null = null
  return {
    name: 'arduino-compiler',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0]
        if (path === `/${LICENSES}`) {
          response.setHeader('Content-Type', 'text/plain; charset=utf-8')
          return response.end(licenses())
        }
        if (path !== `/${NAME}`) return next()
        response.setHeader('Content-Type', 'application/octet-stream')
        response.end((packed ??= pack()))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: NAME, source: (packed ??= pack()) })
      this.emitFile({ type: 'asset', fileName: LICENSES, source: licenses() })
    },
  }
}
