import { expect, test } from 'vitest'
import { construction } from '../src/packs/construction'
import { grocery } from '../src/packs/grocery'

test('each pack carries its own name', () => {
  expect(grocery.name).toBe('grocery')
  expect(construction.name).toBe('construction')
})
