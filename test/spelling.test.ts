import { describe, expect, test } from 'vitest'
import { isSwapped } from '../src/spelling'

describe('isSwapped', () => {
  test.each([
    ['onoin', 'onion'],
    ['cemnet', 'cement'],
    ['tomtao', 'tomato'],
    ['slat', 'salt'],
    ['onino', 'onion'],
  ])('%s is %s with two letters swapped', (typed, word) => {
    expect(isSwapped(typed, word)).toBe(true)
  })

  test.each([
    ['onion', 'onion', 'the same word'],
    ['noion', 'onion', 'the first letter is wrong'],
    ['ogr', 'org', 'too short'],
    ['onon', 'onion', 'a letter is missing'],
    ['union', 'onion', 'another letter'],
    ['cmenet', 'cement', 'three letters moved'],
    ['tmoaot', 'tomato', 'two swaps'],
    ['மலண்', 'மணல்', 'not English letters'],
  ])('%s and %s: %s', (typed, word) => {
    expect(isSwapped(typed, word)).toBe(false)
  })
})
