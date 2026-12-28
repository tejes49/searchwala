import { describe, expect, test } from 'vitest'
import { sounds } from '../../src/sound'

const say = (word: string) => sounds(word).join(' ')

describe('nine scripts', () => {
  test.each([
    ['Devanagari', 'प्याज', 'P Y a S'],
    ['Bengali', 'আলু', 'a L u'],
    ['Gurmukhi', 'ਆਲੂ', 'a L u'],
    ['Gujarati', 'બટાટા', 'P a T a T'],
    ['Odia', 'ଆଳୁ', 'a L u'],
    ['Tamil', 'வெங்காயம்', 'V e N K a Y a M'],
    ['Telugu', 'పాలు', 'P a L u'],
    ['Kannada', 'ಹಾಲು', 'H a L u'],
    ['Malayalam', 'തക്കാളി', 'T a K a L i'],
  ])('%s: %s', (_script, word, expected) => {
    expect(say(word)).toBe(expected)
  })

  test('the same letters give the same sounds in every script', () => {
    for (let block = 0x0900; block < 0x0d80; block += 0x80) {
      const kamala = String.fromCharCode(block + 0x15, block + 0x2e, block + 0x32)
      expect(say(kamala)).toBe('K a M a L')
    }
  })
})

describe('script exceptions', () => {
  test('Tamil ற்ற is tr, and a single ற is r', () => {
    expect(say('காற்று')).toBe(say('kaatru'))
    expect(say('வெற்றி')).toBe(say('vetri'))
    expect(say('கறி')).toBe(say('kari'))
  })

  test('Malayalam റ്റ is tt, and ന്റ is nt', () => {
    expect(say('കാറ്റ്')).toBe('K a T')
    expect(say('സിമന്റ്')).toBe('S i M a N T')
    expect(say('സിമൻറ്')).toBe('S i M a N T')
    expect(say('കറി')).toBe('K a R i')
  })

  test.each([
    ['ൺ', 'N'],
    ['ൻ', 'N'],
    ['ർ', 'R'],
    ['ൽ', 'L'],
    ['ൾ', 'L'],
    ['ൿ', 'K'],
  ])('Malayalam chillu %s has no vowel after it', (chillu, sound) => {
    expect(say(`പാ${chillu}`)).toBe(`P a ${sound}`)
  })

  test('Malayalam chillu typed the old way, with a joiner, is the same', () => {
    expect(say('പാല്\u200d')).toBe(say('പാൽ'))
  })

  test('Bengali য is j, য় is y, and a joined য stays y', () => {
    expect(say('যব')).toBe('S a P')
    expect(say('পেঁয়াজ')).toBe('P e N Y a S')
    expect(say('ব্যাগ')).toBe('P Y a K')
  })

  test('Bengali ৎ has no vowel, and Assamese ৰ ৱ are r and v', () => {
    expect(say('সৎ')).toBe('S a T')
    expect(say('ৰাৱা')).toBe('R a V')
  })

  test('Odia ଯ is j and ୟ is y', () => {
    expect(say('ଯବ')).toBe('S a P')
    expect(say('ୟବ')).toBe('Y a P')
  })

  test('Gurmukhi tippi is n, addak is silent, ੜ is r', () => {
    expect(say('ਅੰਬ')).toBe('a N P')
    expect(say('ਮੱਖਣ')).toBe('M a K a N')
    expect(say('ਗੁੜ')).toBe('K u R')
  })

  test('nukta letters: ड़ ढ़ are r, the others keep their plain sound', () => {
    expect(say('गुड़')).toBe('K u R')
    expect(say('गुड')).toBe('K u T')
    expect(say('ढ़ा')).toBe('R a')
    expect(say('ज़ीरा')).toBe(say('जीरा'))
    expect(say('फ़ल')).toBe(say('फल'))
  })

  test('Telugu ౘ and Kannada ೞ break the shared letter order', () => {
    expect(say('ౘా')).toBe('S a')
    expect(say('ೞಾ')).toBe('L a')
  })
})

describe('Unicode forms', () => {
  test.each([
    ['Tamil o', 'கொத்தமல்லி'],
    ['Bengali o', 'টমেটো'],
    ['Malayalam o', 'കൊടി'],
    ['Kannada o', 'ಟೊಮೇಟೊ'],
    ['Telugu ai', 'కైమా'],
    ['Odia o', 'କୋବି'],
    ['Devanagari nukta', 'गुड़'],
    ['Latin accents', 'veṅkāyam'],
  ])('composed and decomposed %s are the same', (_name, word) => {
    expect(sounds(word.normalize('NFD'))).toEqual(sounds(word.normalize('NFC')))
  })

  test('single-character nukta letters match the two-character form', () => {
    expect(say('\u0917\u0941\u095c')).toBe(say('\u0917\u0941\u0921\u093c'))
    expect(say('\u09df\u09be')).toBe(say('\u09af\u09bc\u09be'))
  })
})

describe('English letters', () => {
  test.each([
    ['vengaayam', 'வெங்காயம்'],
    ['VENGAAYAM', 'வெங்காயம்'],
    ['thakkali', 'takali'],
    ['pyaaz', 'pyaz'],
    ['doodh', 'dudh'],
    ['pazham', 'பழம்'],
  ])('%s and %s', (a, b) => {
    expect(say(a)).toBe(say(b))
  })

  test('c is soft before e, i and y', () => {
    expect(say('cement')).toBe('S e M e N T')
    expect(say('curd')).toBe('K u R T')
  })
})

describe('odd input', () => {
  test.each(['', '   ', '🧅', '12', '௧௨', '!!!', '日本語', '\u0bcd', '\ud83e'])('%j', (input) => {
    expect(sounds(input)).toEqual([])
  })

  test('emoji and digits inside a word are skipped', () => {
    expect(say('🧅onion5')).toBe(say('onion'))
  })

  test('a word in two scripts reads both parts', () => {
    expect(say('பால்milk')).toBe('P a L M i L K')
  })

  test('very long input finishes and keeps every sound', () => {
    expect(sounds('ka'.repeat(50_000))).toHaveLength(99_999)
    expect(sounds('கா'.repeat(50_000))).toHaveLength(99_999)
  })
})
