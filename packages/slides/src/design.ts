/** An element (`t`) or a text (`x`) of the recorded page. `i` is its number, `n` its namespace, `a` its attributes and `c` what is inside. */
export interface SavedNode {
  i: number
  x?: string
  t?: string
  n?: string
  a?: [string, string][]
  c?: SavedNode[]
}

/** After `time` ms: an attribute (a), a text (t) or the children (c) of a node change. */
export type Change = [time: number, kind: 'a', id: number, name: string, value: string | null] | [time: number, kind: 't', id: number, text: string] | [time: number, kind: 'c', id: number, children: (number | SavedNode)[]]

/** A Canva design, recorded by tools/canva_export.py */
export interface Design {
  width: number
  height: number
  /** The elements around the slides, because the styles need them. */
  around: { tag: string; class: string; style: string }[]
  /** One for each time you press Next. */
  steps: { page: number; start: SavedNode; events: Change[] }[]
  css: string
}

const TYPES: Record<string, string> = { svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', mp4: 'video/mp4', woff: 'font/woff', woff2: 'font/woff2' }

/** Opens the zip of tools/canva_export.py. null when it is some other zip. */
export async function openDesign(zip: Uint8Array): Promise<Design | null> {
  const { unzip, strFromU8 } = await import('fflate')
  const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) =>
    unzip(zip, { filter: ({ name }) => /^(slides\.js|canva\.css|assets\/[\w.]+)$/.test(name) }, (error, files) => (error ? reject(error) : resolve(files))),
  )
  if (!files['slides.js'] || !files['canva.css']) return null

  const addresses = new Map<string, string>()
  for (const [name, data] of Object.entries(files))
    if (name.startsWith('assets/')) addresses.set(name, URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: TYPES[name.split('.').pop()!] ?? '' })))
  const withAddresses = (file: Uint8Array) => strFromU8(file).replace(/assets\/\w+(\.\w+)?/g, (name) => addresses.get(name) ?? name)

  const saved = JSON.parse(withAddresses(files['slides.js']).replace(/^window\.CANVA = /, '')) as Omit<Design, 'css'>
  if (!(saved.width > 0 && saved.height > 0) || !Array.isArray(saved.steps) || !saved.steps.length) throw new Error('There are no pages in it')
  return { ...saved, css: withAddresses(files['canva.css']) }
}

/** Gives a design by its id. `getZip` gets the zip as base64. The browser keeps it, so a PC only downloads it once. */
export function designLoader(getZip: (id: string) => Promise<string>) {
  const designs = new Map<string, Promise<Design>>()
  const load = async (id: string) => {
    // Not there in a page without https
    const kept = await globalThis.caches?.open('digital-lab-designs').catch(() => undefined)
    const key = `/design/${id}`
    let response = await kept?.match(key)
    if (!response) {
      response = await fetch(`data:application/zip;base64,${await getZip(id)}`)
      await kept?.put(key, response.clone()).catch(() => {})
    }
    const design = await openDesign(new Uint8Array(await response.arrayBuffer()))
    if (!design) throw new Error(`${id} is not a design`)
    return design
  }
  return (id: string) => {
    let design = designs.get(id)
    if (!design) {
      design = load(id)
      designs.set(id, design)
      design.catch(() => designs.delete(id))
    }
    return design
  }
}
