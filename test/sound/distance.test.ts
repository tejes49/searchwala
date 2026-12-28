import { describe, expect, test } from 'vitest'
import { listen, prepare, similarity } from '../../src/sound'

const score = (a: string, b: string) => similarity(prepare(listen(a)), prepare(listen(b)))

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

describe('"ye" at the start of a word', () => {
  test.each([
    ['yennai', 'எண்ணெய்', 0.85],
    ['yelumichai', 'எலுமிச்சை', 0.95],
  ])('%s matches %s', (typed, word, least) => {
    expect(score(typed, word)).toBeGreaterThanOrEqual(least)
  })

  test('costs almost nothing, whichever word has the y', () => {
    expect(score('yelumichai', 'elumichai')).toBeGreaterThan(0.98)
    expect(score('elumichai', 'yelumichai')).toBeGreaterThan(0.98)
  })

  test('a y elsewhere, or before another vowel, still costs', () => {
    expect(score('yaani', 'aani')).toBeLessThan(0.9)
    expect(score('kyeru', 'keru')).toBeLessThan(0.95)
  })
})

describe('fine details break near ties', () => {
  // The typed word, the word it means, and one that has the same sounds but not the same letters.
  test.each([
    ['manal', 'மணல்', 'മഞ്ഞൾ'],
    ['chawal', 'चावल', 'സവാള'],
    ['baalu', 'बालू', 'పాలు'],
  ])('%s is %s, not %s', (typed, right, wrong) => {
    expect(score(typed, right)).toBeGreaterThan(score(typed, wrong))
  })

  test('letters that Tamil does not tell apart cost nothing', () => {
    expect(score('milagay', 'மிளகாய்')).toBe(score('milakay', 'மிளகாய்'))
    expect(score('kambi', 'கம்பி')).toBe(1)
    expect(score('kampi', 'கம்பி')).toBe(1)
  })

  test('they stay small', () => {
    expect(score('dahi', 'tahi')).toBeGreaterThan(0.9)
    expect(score('paal', 'pal')).toBeGreaterThan(0.95)
  })
})

describe('spellings that hide a sound', () => {
  test.each([
    ['nei', 'நெய்'],
    ['ney', 'நெய்'],
    ['theyila', 'தேயிலை'],
    ['kayaru', 'கயிறு'],
    ['thengai', 'தேங்காய்'],
    ['gud', 'गुड़'],
    ['allam', 'అల్లం'],
  ])('%s is close to %s', (typed, word) => {
    expect(score(typed, word)).toBeGreaterThan(0.9)
  })
})
