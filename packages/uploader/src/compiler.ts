import { UploadError } from './problem'
import type { Answer } from './worker'

let worker: Worker | null = null
let lastId = 0

/** Compiles a sketch with the real Arduino compiler. The first time it has to load, which takes a moment. */
export function toHex(code: string): Promise<string> {
  worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const current = worker
  const id = ++lastId
  return new Promise((resolve, reject) => {
    const finish = () => {
      current.removeEventListener('message', onMessage)
      current.removeEventListener('error', onError)
    }
    const fail = (error: UploadError) => {
      finish()
      reject(error)
    }
    const onMessage = ({ data }: MessageEvent<Answer>) => {
      if (data.id !== id) return
      if ('mistake' in data) return fail(new UploadError('mistake', data.mistake.message, data.mistake.line))
      if ('failed' in data) return fail(new UploadError('compilerMissing', data.failed))
      finish()
      resolve(data.hex)
    }
    const onError = () => {
      current.terminate()
      worker = null
      fail(new UploadError('compilerMissing'))
    }
    current.addEventListener('message', onMessage)
    current.addEventListener('error', onError)
    current.postMessage({ id, code, toolchain: new URL('toolchain.bin', document.baseURI).href })
  })
}
