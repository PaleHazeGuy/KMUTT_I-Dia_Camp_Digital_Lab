type SavePicker = (options: { suggestedName: string; types: { accept: Record<string, string[]> }[] }) => Promise<{
  name: string
  createWritable: () => Promise<{ write: (text: string) => Promise<void>; close: () => Promise<void> }>
}>

/** Gives the name it was saved as, or null when canceled. */
export async function saveFile(name: string, text: string): Promise<string | null> {
  // Lets you pick the name and the folder. Only Chrome and Edge have it
  const { showSaveFilePicker } = window as { showSaveFilePicker?: SavePicker }
  if (showSaveFilePicker) {
    const file = await showSaveFilePicker({ suggestedName: name, types: [{ accept: { 'application/json': ['.json'] } }] }).catch((error: Error) => {
      if (error.name === 'AbortError') return null
      throw error
    })
    if (!file) return null
    const writing = await file.createWritable()
    await writing.write(text)
    await writing.close()
    return file.name
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  return name
}

export function pickFile(onPick: (file: File) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = () => input.files?.[0] && onPick(input.files[0])
  input.click()
}
