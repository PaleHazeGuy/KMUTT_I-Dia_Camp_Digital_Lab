import { CONSTANTS, FUNCTIONS, LATER, SERIAL, show, STRING, type LibraryFunction } from './library'
import type { Program, Step } from './machine'
import { parse, type Expression, type Routine, type Statement, type Variable } from './parse'
import { closest, SketchError, type Place, type Problem } from './problem'
import { BYTES, common, fit, isArray, isNumber, isText, nameOf, type NumberType, type Type, type Value } from './types'

interface Slot {
  type: Type
  global: boolean
  index: number
  constant: boolean
  /** Known before the sketch runs, so it can be the size of an array. */
  known?: number
}

/** Something that can be changed: a variable or a place in an array. */
interface Target {
  type: Type
  /** Puts what is needed to find it on the stack. */
  find: () => void
  /** Puts the same things on the stack again. */
  again: () => void
  load: () => void
  /** Leaves the new value on the stack. */
  store: () => void
}

interface Label {
  at: number
}

/** Checks a sketch and turns it into steps. Stops at the first problem, so beginners fix one thing at a time. */
export function compile(code: string): { program: Program | null; problem: Problem | null } {
  try {
    return { program: new Compiler(code).build(), problem: null }
  } catch (error) {
    if (!(error instanceof SketchError)) throw error
    return { program: null, problem: error.problem }
  }
}

class Compiler {
  private steps: Step[] = []
  private places: Place[] = []
  private place: Place = { from: 0, to: 0 }
  private globals = 0
  private locals = 0
  /** Names by block, the innermost last. */
  private scopes: Map<string, Slot>[] = [new Map()]
  private routines = new Map<string, { routine: Routine; start: Label; types: Type[] }>()
  private returns: Type = 'void'
  private breaks: Label[] = []
  private continues: Label[] = []
  private readonly sketch
  private readonly startsSerial: boolean

  constructor(code: string) {
    this.sketch = parse(code)
    this.startsSerial = /\bSerial\s*\.\s*begin\b/.test(code)
  }

  build(): Program {
    const { variables, routines } = this.sketch
    for (const routine of routines) {
      if (this.routines.has(routine.name) || routine.name in FUNCTIONS) throw new SketchError('nameTaken', routine, routine.name)
      const types = routine.parameters.map(({ type, sizes }) => sizes.reduceRight<Type>((of) => ({ of, size: 0 }), type))
      this.routines.set(routine.name, { routine, start: { at: 0 }, types })
    }
    variables.forEach((variable) => this.declare(variable))

    // setup once, then loop forever
    this.place = { from: 0, to: 0 }
    const again: Label = { at: 0 }
    for (const name of ['setup', 'loop']) {
      const found = this.routines.get(name)
      if (!found) throw new SketchError('unknownFunction', { from: 0, to: 0 }, name, closest(name, this.routines.keys()))
      if (name === 'loop') this.mark(again)
      this.add((m) => m.call(found.start.at, []))
      this.add((m) => m.pop())
    }
    this.jump(again)

    for (const { routine, start, types } of this.routines.values()) {
      this.mark(start)
      this.locals = 0
      this.returns = routine.returns
      this.scoped(() => {
        routine.parameters.forEach((parameter, index) => this.name(parameter, types[index], false))
        this.statement(routine.body)
      })
      // The end of a function without a return
      this.place = { from: routine.body.to - 1, to: routine.body.to }
      this.add((m) => {
        m.push(routine.returns === 'String' ? '' : 0)
        m.leave()
      })
    }
    return { steps: this.steps, places: this.places, globals: this.globals }
  }

  private add(step: Step) {
    this.steps.push(step)
    this.places.push(this.place)
  }

  private mark(label: Label) {
    label.at = this.steps.length
  }

  private jump(label: Label) {
    this.add((m) => {
      m.at = label.at
    })
  }

  private jumpIf(value: boolean, label: Label) {
    this.add((m) => {
      if (!!m.pop() === value) m.at = label.at
    })
  }

  private scoped(inside: () => void) {
    this.scopes.push(new Map())
    inside()
    this.scopes.pop()
  }

  private name(variable: Variable, type: Type, global: boolean): Slot {
    const scope = this.scopes[this.scopes.length - 1]
    const atTop = this.scopes.length === 1
    if (scope.has(variable.name) || (atTop && this.routines.has(variable.name)) || variable.name in CONSTANTS)
      throw new SketchError('nameTaken', variable, variable.name)
    const slot: Slot = { type, global, index: global ? this.globals++ : this.locals++, constant: variable.constant }
    scope.set(variable.name, slot)
    return slot
  }

  private find(name: string): Slot | undefined {
    return this.scopes.findLast((scope) => scope.has(name))?.get(name)
  }

  private declare(variable: Variable) {
    this.place = variable
    const { value, sizes } = variable
    if (variable.type === 'void') throw new SketchError('wrongType', variable, 'void')
    const global = this.scopes.length === 1 || variable.keeps

    // char name[] = "text" is just a text
    const asText = variable.type === 'char' && sizes.length === 1 && value?.kind === 'text'
    let type: Type = asText ? 'text' : variable.type
    if (!asText) {
      const counts = sizes.map((size, index) => {
        if (size) {
          const count = this.constant(size)
          if (count === undefined || count < 1) throw new SketchError('arraySize', size)
          return count
        }
        if (index || value?.kind !== 'list') throw new SketchError('arraySize', variable)
        return value.items.length
      })
      for (const size of counts.reverse()) type = { of: type, size }
    }

    const skip: Label = { at: 0 }
    // A static variable only gets its first value once
    if (variable.keeps && this.scopes.length > 1) {
      const done = this.globals++
      this.add((m) => {
        if (m.globals[done]) m.at = skip.at
        m.globals[done] = 1
      })
    }
    if (isArray(type)) this.array(type, value, variable)
    else if (!value) {
      const empty = isText(type) ? '' : 0
      this.add((m) => m.push(empty))
    } else {
      if (value.kind === 'list') throw new SketchError('notArray', value, variable.name)
      this.value(value, type)
    }
    // Named after its value, so `int a = a;` is a mistake
    const slot = this.name(variable, type, global)
    if (variable.constant && value && isNumber(type)) {
      const known = this.constant(value)
      if (known !== undefined) slot.known = fit(known, type)
    }
    this.save(slot)
    this.add((m) => m.pop())
    this.mark(skip)
  }

  /** Puts a new array on the stack. */
  private array(type: Extract<Type, object>, value: Expression | null, place: Place) {
    if (value && value.kind !== 'list') throw new SketchError('notAssignable', value)
    const items = value?.items ?? []
    if (items.length > type.size) throw new SketchError('arraySize', place)
    const { of, size } = type
    for (let index = 0; index < size; index++) {
      const item = items[index]
      if (isArray(of)) this.array(of, item ?? null, place)
      else if (item) this.value(item, of)
      else if (index >= items.length) {
        const [empty, left] = [isText(of) ? '' : 0, size - index]
        this.add((m) => {
          for (let i = 0; i < left; i++) m.push(empty)
        })
        break
      }
    }
    this.add((m) => m.push(m.stack.splice(m.stack.length - size, size)))
  }

  private save({ global, index }: Slot) {
    this.add(
      global
        ? (m) => {
            m.globals[index] = m.stack[m.stack.length - 1]
          }
        : (m) => {
            m.locals[index] = m.stack[m.stack.length - 1]
          },
    )
  }

  private statement(node: Statement) {
    this.place = node
    switch (node.kind) {
      case 'declare':
        node.variables.forEach((variable) => this.declare(variable))
        break
      case 'expression':
        this.expression(node.value)
        this.add((m) => m.pop())
        break
      case 'block':
        this.scoped(() => node.body.forEach((child) => this.statement(child)))
        break
      case 'if': {
        const [no, end]: Label[] = [{ at: 0 }, { at: 0 }]
        this.test(node.test)
        this.jumpIf(false, no)
        this.scoped(() => this.statement(node.yes))
        if (node.no) this.jump(end)
        this.mark(no)
        if (node.no) this.scoped(() => this.statement(node.no!))
        this.mark(end)
        break
      }
      case 'while':
        this.loop(node.test, null, node.body)
        break
      case 'for':
        this.scoped(() => {
          if (node.first) this.statement(node.first)
          this.loop(node.test, node.next, node.body)
        })
        break
      case 'do': {
        const [start, check, end]: Label[] = [{ at: 0 }, { at: 0 }, { at: 0 }]
        this.mark(start)
        this.inside(end, check, node.body)
        this.mark(check)
        this.test(node.test)
        this.jumpIf(true, start)
        this.mark(end)
        break
      }
      case 'switch':
        this.choose(node)
        break
      case 'break':
      case 'continue': {
        const label = (node.kind === 'break' ? this.breaks : this.continues).at(-1)
        if (!label) throw new SketchError('outsideLoop', node, node.kind)
        this.jump(label)
        break
      }
      case 'return':
        if (node.value && this.returns === 'void') throw new SketchError('noValue', node.value, 'return')
        if (!node.value && this.returns !== 'void') throw new SketchError('missing', node, nameOf(this.returns))
        if (node.value) this.value(node.value, this.returns)
        else this.add((m) => m.push(0))
        this.add((m) => m.leave())
    }
  }

  private loop(test: Expression | null, next: Expression | null, body: Statement) {
    const [start, step, end]: Label[] = [{ at: 0 }, { at: 0 }, { at: 0 }]
    this.mark(start)
    if (test) {
      this.test(test)
      this.jumpIf(false, end)
    }
    this.inside(end, step, body)
    this.mark(step)
    if (next) {
      this.expression(next)
      this.add((m) => m.pop())
    }
    this.jump(start)
    this.mark(end)
  }

  private inside(end: Label, step: Label, body: Statement) {
    this.breaks.push(end)
    this.continues.push(step)
    this.scoped(() => this.statement(body))
    this.breaks.pop()
    this.continues.pop()
  }

  private choose(node: Extract<Statement, { kind: 'switch' }>) {
    const index = this.locals++
    const end: Label = { at: 0 }
    this.number(node.value)
    this.add((m) => {
      m.locals[index] = m.pop()
    })
    const labels = node.cases.map(({ test }) => {
      const label: Label = { at: 0 }
      if (test) {
        const known = this.constant(test)
        if (known === undefined) throw new SketchError('constant', test)
        this.add((m) => {
          if (m.locals[index] === known) m.at = label.at
        })
      }
      return label
    })
    this.jump(labels[node.cases.findIndex(({ test }) => !test)] ?? end)
    this.breaks.push(end)
    this.scoped(() =>
      node.cases.forEach(({ body }, index) => {
        this.mark(labels[index])
        body.forEach((child) => this.statement(child))
      }),
    )
    this.breaks.pop()
    this.mark(end)
  }

  /** The value of an expression that never changes, or undefined. */
  private constant(node: Expression): number | undefined {
    if (node.kind === 'number') return node.value
    if (node.kind === 'name') return this.find(node.name)?.known ?? (this.find(node.name) ? undefined : CONSTANTS[node.name]?.value)
    if (node.kind === 'unary' && node.op === '-') {
      const value = this.constant(node.of)
      return value === undefined ? undefined : -value
    }
    if (node.kind === 'size') return this.sizeOf(node.of)
    if (node.kind !== 'binary') return undefined
    const [a, b] = [this.constant(node.left), this.constant(node.right)]
    if (a === undefined || b === undefined) return undefined
    return { '+': a + b, '-': a - b, '*': a * b, '/': b ? Math.trunc(a / b) : undefined }[node.op]
  }

  private sizeOf(of: Expression | Type): number {
    let type = of as Type
    if (typeof of === 'object' && 'kind' in of) {
      // Only the type matters, so forget the steps
      const { length } = this.steps
      type = this.expression(of)
      this.steps.length = this.places.length = length
    }
    if (isArray(type)) return type.size * this.sizeOf(type.of)
    return isNumber(type) ? BYTES[type] : 2
  }

  /** A condition. */
  private test(node: Expression) {
    this.number(node)
  }

  private number(node: Expression): NumberType {
    const type = this.expression(node)
    if (!isNumber(type)) throw this.wrong(node, type, 'number')
    return type
  }

  /** An expression, changed into this type. */
  private value(node: Expression, to: Type) {
    this.convert(this.expression(node), to, node)
  }

  private wrong(place: Place, type: Type, expected: string) {
    return type === 'void' ? new SketchError('noValue', place) : new SketchError('wrongType', place, nameOf(type), expected)
  }

  private convert(from: Type, to: Type, place: Place) {
    if (isNumber(from) && isNumber(to)) {
      if (from !== to) this.add((m) => m.push(fit(m.pop<number>(), to)))
      return
    }
    if (isArray(from) && isArray(to) && nameOf(from) === nameOf(to)) return
    if (from === to && from !== 'void') return
    if (from === 'text' && to === 'String') return
    throw this.wrong(place, from, isNumber(to) ? 'number' : nameOf(to))
  }

  /** Turns the value on the stack into text. */
  private toText(type: Type, place: Place) {
    if (isArray(type) || type === 'void') throw this.wrong(place, type, 'text')
    if (isNumber(type)) this.add((m) => m.push(show(m.pop(), type)))
  }

  /** Leaves one value on the stack. */
  private expression(node: Expression): Type {
    const outer = this.place
    this.place = node
    const type = this.evaluate(node)
    this.place = outer
    return type
  }

  private evaluate(node: Expression): Type {
    switch (node.kind) {
      case 'number':
      case 'text': {
        const { value } = node
        this.add((m) => m.push(value))
        return node.kind === 'text' ? 'text' : node.type
      }
      case 'name':
        return this.read(node)
      case 'index': {
        const target = this.target(node)
        target.find()
        target.load()
        return target.type
      }
      case 'size': {
        const size = this.sizeOf(node.of)
        this.add((m) => m.push(size))
        return 'uint'
      }
      case 'cast': {
        const from = this.expression(node.of)
        if (node.type === 'String') this.toText(from, node.of)
        else this.convert(from, node.type, node.of)
        return node.type
      }
      case 'list':
        throw new SketchError('unexpected', node, '{')
      case 'unary': {
        const type = this.number(node.of)
        if (node.op === '!') {
          this.add((m) => m.push(m.pop() ? 0 : 1))
          return 'bool'
        }
        const result = common(type, 'int')
        if (node.op === '-') this.add((m) => m.push(fit(-m.pop<number>(), result)))
        if (node.op === '~') this.add((m) => m.push(fit(~m.pop<number>(), result)))
        return result
      }
      case 'step': {
        const target = this.target(node.of, true)
        const { type } = target
        if (!isNumber(type)) throw this.wrong(node.of, type, 'number')
        const by = node.op === '++' ? 1 : -1
        target.find()
        target.again()
        target.load()
        this.add((m) => m.push(fit(m.pop<number>() + by, type)))
        target.store()
        // a++ gives the value from before
        if (!node.before) this.add((m) => m.push(fit(m.pop<number>() - by, type)))
        return type
      }
      case 'assign':
        return this.assign(node)
      case 'choose': {
        const [no, end]: Label[] = [{ at: 0 }, { at: 0 }]
        this.test(node.test)
        this.jumpIf(false, no)
        const yesType = this.expression(node.yes)
        // The type also depends on the second value, which is not known yet
        const fix = this.steps.length
        this.add(() => {})
        this.jump(end)
        this.mark(no)
        const noType = this.expression(node.no)
        const type = isNumber(yesType) && isNumber(noType) ? common(yesType, noType) : isText(yesType) && isText(noType) ? 'String' : yesType
        this.convert(noType, type, node.no)
        if (isNumber(type)) this.steps[fix] = (m) => m.push(fit(m.pop<number>(), type))
        this.mark(end)
        return type
      }
      case 'binary':
        return this.binary(node)
      case 'call':
        return this.call(node)
      case 'method':
        return this.method(node)
    }
  }

  private read(node: Extract<Expression, { kind: 'name' }>): Type {
    const slot = this.find(node.name)
    if (slot) {
      const { index } = slot
      this.add(slot.global ? (m) => m.push(m.globals[index]) : (m) => m.push(m.locals[index]))
      return slot.type
    }
    const constant = CONSTANTS[node.name]
    if (constant) {
      this.add((m) => m.push(constant.value))
      return constant.type
    }
    // B101 is the old way to write 0b101, and `while (!Serial)` waits for the serial port
    if (/^B[01]{1,8}$/.test(node.name) || node.name === 'Serial') {
      const value = node.name === 'Serial' ? 1 : parseInt(node.name.slice(1), 2)
      this.add((m) => m.push(value))
      return 'int'
    }
    if (this.routines.has(node.name) || node.name in FUNCTIONS) throw new SketchError('missing', { from: node.to - 1, to: node.to }, '(')
    throw new SketchError('unknownName', node, node.name, closest(node.name, this.names()))
  }

  private names() {
    return [...this.scopes.flatMap((scope) => [...scope.keys()]), ...Object.keys(CONSTANTS)]
  }

  private target(node: Expression, change = false): Target {
    if (node.kind === 'name') {
      const slot = this.find(node.name)
      if (!slot && !(node.name in CONSTANTS)) throw new SketchError('unknownName', node, node.name, closest(node.name, this.names()))
      if (!slot || (change && slot.constant)) throw new SketchError('constant', node, node.name)
      if (isArray(slot.type) && change) throw new SketchError('notAssignable', node)
      return {
        type: slot.type,
        find: () => {},
        again: () => {},
        load: () => void this.read(node),
        store: () => this.save(slot),
      }
    }
    if (node.kind !== 'index') throw new SketchError('notAssignable', node)
    if (change) this.checkChange(node)
    // Reading the type also writes the steps, so do that in find()
    const { length } = this.steps
    const outside = this.expression(node.of)
    this.steps.length = this.places.length = length
    if (!isArray(outside) && !isText(outside)) throw new SketchError('notArray', node.of)
    if (!isArray(outside) && change) throw new SketchError('notAssignable', node)
    return {
      type: isArray(outside) ? outside.of : 'char',
      find: () => {
        this.expression(node.of)
        this.number(node.at)
      },
      again: () =>
        this.add((m) => {
          m.stack.push(m.stack[m.stack.length - 2], m.stack[m.stack.length - 1])
        }),
      load: () =>
        this.add((m) => {
          const at = m.pop<number>()
          const list = m.pop<string | Value[]>()
          if (at < 0 || at >= list.length) m.fail('outOfArray', String(at), String(list.length))
          m.push(typeof list === 'string' ? list.charCodeAt(at) : list[at])
        }),
      store: () =>
        this.add((m) => {
          const value = m.pop()
          const at = m.pop<number>()
          const list = m.pop<Value[]>()
          if (at < 0 || at >= list.length) m.fail('outOfArray', String(at), String(list.length))
          list[at] = value
          m.push(value)
        }),
    }
  }

  private checkChange(node: Expression) {
    if (node.kind === 'index') this.checkChange(node.of)
    if (node.kind === 'name' && this.find(node.name)?.constant) throw new SketchError('constant', node, node.name)
  }

  private assign(node: Extract<Expression, { kind: 'assign' }>): Type {
    const target = this.target(node.target, true)
    const { type } = target
    target.find()
    if (node.op === '=') this.value(node.value, type)
    else {
      target.again()
      target.load()
      const right = this.expression(node.value)
      const result = this.calculate(node.op.slice(0, -1), type, right, node.target, node.value)
      this.convert(result, type, node.value)
    }
    target.store()
    return type
  }

  private binary(node: Extract<Expression, { kind: 'binary' }>): Type {
    if (node.op === '&&' || node.op === '||') {
      const end: Label = { at: 0 }
      const stops = node.op === '||'
      this.number(node.left)
      this.add((m) => {
        const value = !!m.pop()
        if (value !== stops) return
        m.push(value ? 1 : 0)
        m.at = end.at
      })
      this.number(node.right)
      this.add((m) => m.push(m.pop() ? 1 : 0))
      this.mark(end)
      return 'bool'
    }
    const left = this.expression(node.left)
    const right = this.expression(node.right)
    return this.calculate(node.op, left, right, node.left, node.right)
  }

  /** Both values are on the stack, the right one on top. */
  private calculate(op: string, left: Type, right: Type, leftPlace: Place, rightPlace: Place): Type {
    if (isText(left) || isText(right)) {
      if (op === '+') {
        // "text" + 5 does something very strange on a real board
        if (left !== 'String' && right !== 'String') throw new SketchError('textPlus', { from: leftPlace.from, to: rightPlace.to })
        this.toText(right, rightPlace)
        if (isNumber(left)) this.add((m) => m.stack.splice(-2, 1, show(m.stack.at(-2)!, left)))
        else if (!isText(left)) throw this.wrong(leftPlace, left, 'text')
        this.add((m) => {
          const end = m.pop<string>()
          m.push(m.pop<string>() + end)
        })
        return 'String'
      }
      if (!isText(left)) throw this.wrong(leftPlace, left, 'text')
      if (!isText(right)) throw this.wrong(rightPlace, right, 'text')
      if (!(op in COMPARE)) throw this.wrong(leftPlace, left, 'number')
    } else {
      if (!isNumber(left)) throw this.wrong(leftPlace, left, 'number')
      if (!isNumber(right)) throw this.wrong(rightPlace, right, 'number')
    }

    const compare = COMPARE[op]
    if (compare) {
      const type = isNumber(left) && isNumber(right) ? common(left, right) : null
      this.add((m) => {
        const [b, a] = [m.pop(), m.pop()]
        m.push(compare(...((type ? [fit(a as number, type), fit(b as number, type)] : [a, b]) as [never, never])) ? 1 : 0)
      })
      return 'bool'
    }

    const type = op === '<<' || op === '>>' ? common(left as NumberType, 'int') : common(left as NumberType, right as NumberType)
    const whole = type !== 'float'
    if (!whole && !['+', '-', '*', '/'].includes(op)) throw this.wrong(left === 'float' ? leftPlace : rightPlace, 'float', 'int')
    const run = CALCULATE[op]
    this.add((m) => {
      const b = m.pop<number>()
      const a = m.pop<number>()
      if (whole && b === 0 && (op === '/' || op === '%')) m.fail('divideByZero')
      m.push(fit(run(fit(a, type), op === '<<' || op === '>>' ? b : fit(b, type)), type))
    })
    return type
  }

  private call(node: Extract<Expression, { kind: 'call' }>): Type {
    const own = this.routines.get(node.name)
    if (!own) {
      const found = FUNCTIONS[node.name]
      if (found) return this.library(found, node.args, node, node.name)
      if (LATER.includes(node.name)) throw new SketchError('notYet', node, node.name)
      throw new SketchError('unknownFunction', node, node.name, closest(node.name, [...this.routines.keys(), ...Object.keys(FUNCTIONS)]))
    }
    const { types, start, routine } = own
    if (node.args.length !== types.length) throw new SketchError('argumentCount', node, node.name, String(types.length))
    node.args.forEach((arg, index) => this.value(arg, types[index]))
    const count = types.length
    this.add((m) => m.call(start.at, m.stack.splice(m.stack.length - count, count)))
    return routine.returns
  }

  private library(found: LibraryFunction, args: Expression[], place: Place, name: string, extra = 0): Type {
    const { takes, optional = 0, returns, run } = found
    if (args.length > takes.length || args.length < takes.length - optional)
      throw new SketchError('argumentCount', place, name, optional ? `${takes.length - optional}–${takes.length}` : String(takes.length))
    const types = args.map((arg, index) => {
      const type = takes[index]
      if (type === 'number') return this.number(arg)
      this.value(arg, type)
      return type as NumberType
    })
    const result = returns === 'same' ? types.reduce(common, 'int') : returns
    const count = args.length + extra
    this.add((m) => {
      const value = run(m, m.stack.splice(m.stack.length - count, count)) ?? 0
      m.push(isNumber(result) ? fit(value as number, result) : value)
    })
    return result
  }

  private method(node: Extract<Expression, { kind: 'method' }>): Type {
    const { of, name, args } = node
    const isSerial = of.kind === 'name' && of.name === 'Serial' && !this.find('Serial')
    if (!isSerial) {
      if (of.kind === 'name' && !this.find(of.name)) throw new SketchError('unknownName', of, of.name, closest(of.name, [...this.names(), 'Serial']))
      const type = this.expression(of)
      if (type !== 'String') throw this.wrong(of, type, 'String')
      if (!(name in STRING)) throw new SketchError('unknownMethod', node, name, closest(name, Object.keys(STRING)))
      return this.library(STRING[name], args, node, name, 1)
    }
    if (!(name in SERIAL)) throw new SketchError('unknownMethod', node, `Serial.${name}`, closest(name, Object.keys(SERIAL)))
    if (name !== 'print' && name !== 'println') return this.library(SERIAL[name], args, node, `Serial.${name}`)

    if (!this.startsSerial) throw new SketchError('serialBegin', node)
    if (args.length > 2 || (!args.length && name === 'print')) throw new SketchError('argumentCount', node, `Serial.${name}`, '1')
    if (!args.length) this.add((m) => m.push(''))
    else {
      const type = this.expression(args[0])
      if (args[1]) {
        this.value(args[1], 'int')
        this.add((m) => {
          const format = m.pop<number>()
          m.push(show(m.pop(), type, format))
        })
      } else this.toText(type, args[0])
    }
    const { run } = SERIAL[name]
    this.add((m) => {
      run(m, [m.pop()])
      m.push(0)
    })
    return 'void'
  }
}

const COMPARE: Record<string, (a: never, b: never) => boolean> = {
  '==': (a, b) => a === b,
  '!=': (a, b) => a !== b,
  '<': (a, b) => a < b,
  '>': (a, b) => a > b,
  '<=': (a, b) => a <= b,
  '>=': (a, b) => a >= b,
}

const CALCULATE: Record<string, (a: number, b: number) => number> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  // Math.imul keeps the last digits of a product that is too big
  '*': (a, b) => (Number.isInteger(a) && Number.isInteger(b) && Math.abs(a * b) > Number.MAX_SAFE_INTEGER ? Math.imul(a, b) : a * b),
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
  '&': (a, b) => a & b,
  '|': (a, b) => a | b,
  '^': (a, b) => a ^ b,
  '<<': (a, b) => a << b,
  '>>': (a, b) => a >> b,
}
