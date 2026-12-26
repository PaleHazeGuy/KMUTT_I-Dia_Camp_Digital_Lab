/** Canva designs that are imported but not saved yet, as zips. */
const waiting = new Map<string, Uint8Array<ArrayBuffer>>()

const NEW = 'new:'
export const isNewDesign = (file = '') => file.startsWith(NEW)

export function addDesign(zip: Uint8Array<ArrayBuffer>) {
  const name = NEW + crypto.randomUUID()
  waiting.set(name, zip)
  return name
}

export const newDesign = (name: string) => waiting.get(name)

export const toBase64 = (data: Uint8Array<ArrayBuffer>) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(new Blob([data]))
  })

export const fromBase64 = async (text: string) => new Uint8Array(await (await fetch(`data:;base64,${text}`)).arrayBuffer())
