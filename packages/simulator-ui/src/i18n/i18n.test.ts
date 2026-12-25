import { PARTS } from '@digital-lab/parts'
import { compile } from '@digital-lab/simulator'
import { expect, test } from 'vitest'
import { en } from './en'
import { th } from './th'

test('Thai describes the same functions, blanks and values', () => {
  const shape = (functions: typeof en.functions) =>
    Object.entries(functions).map(([name, { args, choices }]) => [name, args, Object.entries(choices ?? {}).map(([arg, values]) => [arg, Object.keys(values)])])
  expect(shape(th.functions)).toEqual(shape(en.functions))
})

test('every part has all its words in every language, and code that works', () => {
  for (const { text, pins, settings = [] } of PARTS)
    for (const words of Object.values(text)) {
      expect(Object.keys(words.pins).sort()).toEqual([...pins].sort())
      for (const { key, options, slider } of settings) expect(Object.keys(words.settings![key].options).sort()).toEqual(slider ? [] : [...options].sort())
      if (words.sketch) expect(compile(words.sketch).problem).toBe(null)
    }
})
