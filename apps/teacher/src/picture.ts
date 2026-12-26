const LONGEST_SIDE = 1600
/** The database takes 1.5 million letters. */
const LIMIT = 1_400_000

/** How much smaller it has to be for the database, and for 60 PCs that load it at once. */
export const pictureScale = (width: number, height: number) => LONGEST_SIDE / Math.max(width, height)

export function toPicture(canvas: HTMLCanvasElement): string {
  // Safari can't make WebP and gives a PNG back. JPEG has no see-through parts, so those become white
  let type = 'image/webp'
  if (!canvas.toDataURL(type).startsWith(`data:${type}`)) {
    type = 'image/jpeg'
    const context = canvas.getContext('2d')!
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  for (const quality of [0.85, 0.6, 0.35]) {
    const data = canvas.toDataURL(type, quality)
    if (data.length <= LIMIT) return data
  }
  throw new Error('The picture is too big')
}

export async function shrinkPicture(file: Blob): Promise<string> {
  const address = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = address
    await image.decode()
    const scale = Math.min(1, pictureScale(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return toPicture(canvas)
  } finally {
    URL.revokeObjectURL(address)
  }
}
