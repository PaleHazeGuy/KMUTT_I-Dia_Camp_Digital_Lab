import { expect, test } from 'vitest'
import { LAB_NAME } from '.'

test('uses the Digital Lab name', () => {
  expect(LAB_NAME).toContain('Digital Lab')
})
