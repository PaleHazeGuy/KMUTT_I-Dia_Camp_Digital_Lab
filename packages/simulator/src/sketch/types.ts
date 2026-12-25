/** Same sizes as on an Arduino Uno. `text` is what "quotes" make, String is the Arduino class. */
export type Type = 'void' | NumberType | 'String' | 'text' | ArrayType
export type NumberType = 'bool' | 'char' | 'byte' | 'int' | 'uint' | 'long' | 'ulong' | 'float'

export interface ArrayType {
  of: Type
  size: number
}

/** Arrays are shared, everything else is copied. */
export type Value = number | string | Value[]

export const isArray = (type: Type): type is ArrayType => typeof type === 'object'
export const isNumber = (type: Type): type is NumberType => !isArray(type) && !['void', 'String', 'text'].includes(type)
export const isText = (type: Type) => type === 'String' || type === 'text'

export const BYTES: Record<NumberType, number> = { bool: 1, char: 1, byte: 1, int: 2, uint: 2, long: 4, ulong: 4, float: 4 }

/** Makes a number fit, the way the chip does: an int that gets too big starts again from the bottom. */
export function fit(value: number, type: NumberType): number {
  switch (type) {
    case 'bool':
      return value ? 1 : 0
    case 'char':
      return (value << 24) >> 24
    case 'byte':
      return value & 0xff
    case 'int':
      return (value << 16) >> 16
    case 'uint':
      return value & 0xffff
    case 'long':
      return value | 0
    case 'ulong':
      return value >>> 0
    case 'float':
      return Math.fround(value)
  }
}

/** The type of a calculation with two numbers. Small ones count as int. */
export function common(a: NumberType, b: NumberType): NumberType {
  const order: NumberType[] = ['int', 'uint', 'long', 'ulong', 'float']
  return order[Math.max(0, order.indexOf(a), order.indexOf(b))]
}

export const nameOf = (type: Type): string => {
  if (isArray(type)) return `${nameOf(type.of)}[]`
  return { uint: 'unsigned int', ulong: 'unsigned long', text: 'text' }[type as string] ?? type
}
