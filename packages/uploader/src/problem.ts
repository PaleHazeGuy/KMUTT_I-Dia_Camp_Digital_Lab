/** What can go wrong. The words for each one are in the UI's dictionary. */
export type UploadProblemCode =
  | 'noWebSerial'
  | 'noneChosen'
  | 'portBusy'
  | 'noAnswer'
  | 'wrongChip'
  | 'unplugged'
  | 'badWrite'
  | 'tooBig'
  | 'compilerMissing'
  | 'mistake'

export class UploadError extends Error {
  readonly code: UploadProblemCode
  /** For a mistake in the code: what the compiler says, and where. */
  readonly detail?: string
  readonly line?: number

  constructor(code: UploadProblemCode, detail?: string, line?: number) {
    super(`${code} ${detail ?? ''}`)
    this.code = code
    this.detail = detail
    this.line = line
  }
}
