import { describe, expect, test } from 'vitest'
import { similarity, sounds } from '../../src/sound'

const score = (a: string, b: string) => similarity(sounds(a), sounds(b))

describe('similarity', () => {
  test('the same word in two scripts scores 1', () => {
    expect(score('வெங்காயம்', 'vengaayam')).toBe(1)
  })

  test.each([
    ['வெங்காயம்', 'vengayam'],
    ['प्याज', 'piyaj'],
    ['மிளகாய்', 'milagai'],
    ['சிமெண்ட்', 'simint'],
  ])('%s and %s are close', (a, b) => {
    expect(score(a, b)).toBeGreaterThan(0.84)
  })

  test('a changed vowel costs less than a changed consonant', () => {
    expect(score('manal', 'manel')).toBeGreaterThan(score('manal', 'makal'))
  })

  test('different words score low', () => {
    expect(score('வெங்காயம்', 'laptop')).toBeLessThan(0.5)
  })

  test('the order does not matter, and scores stay between 0 and 1', () => {
    const words = ['வெங்காயம்', 'pyaaz', 'a', 'reti', 'தக்காளி', 'xylophone']
    for (const a of words) {
      for (const b of words) {
        expect(score(a, b)).toBeCloseTo(score(b, a), 10)
        expect(score(a, b)).toBeGreaterThanOrEqual(0)
        expect(score(a, b)).toBeLessThanOrEqual(1)
      }
    }
  })

  test('nothing is similar to a word without sounds', () => {
    expect(score('', '')).toBe(0)
    expect(score('123', 'a')).toBe(0)
  })
})
