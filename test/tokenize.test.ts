import { expect, test } from 'vitest'
import { tokenize } from '../src/tokenize'

const words = (text: string) => tokenize(text).words

test('splits on spaces and punctuation, in lower case', () => {
  expect(words('Red-Clay  Brick, (new)/old')).toEqual(['red', 'clay', 'brick', 'new', 'old'])
  expect(words("Farmer's நெல்।அரிசி")).toEqual(['farmers', 'நெல்', 'அரிசி'])
})

test.each(['வெங்காயம்', 'प्याज', 'পেঁয়াজ', 'ಈರುಳ್ಳಿ', 'ഉരുളക്കിഴങ്ങ്', 'ਗੁੜ'])(
  'keeps the vowel signs of %s attached',
  (word) => {
    expect(words(word)).toEqual([word.normalize('NFC')])
    expect(words(word.normalize('NFD'))).toEqual([word.normalize('NFC')])
  },
)

test('separates numbers from units and words', () => {
  expect(tokenize('12mm kambi')).toEqual({
    words: ['kambi'],
    sizes: [{ amount: '12', unit: 'mm' }],
  })
  expect(tokenize('OPC53 cement 1,000 nos 1.5 kgs').sizes).toEqual([
    { amount: '53', unit: '' },
    { amount: '1000', unit: 'pc' },
    { amount: '1.5', unit: 'kg' },
  ])
})

test('reads Indian digits and units', () => {
  expect(tokenize('வெங்காயம் ௨ கிலோ')).toEqual({
    words: ['வெங்காயம்'],
    sizes: [{ amount: '2', unit: 'kg' }],
  })
})

test('short units count only after a number', () => {
  expect(words('M-Sand')).toEqual(['m', 'sand'])
  expect(words('green gram 500 gram')).toEqual(['green', 'gram'])
  expect(words('sand 5 m')).toEqual(['sand'])
})

test('words that JavaScript objects already use are ordinary words', () => {
  expect(words('constructor toString')).toEqual(['constructor', 'tostring'])
})

test.each(['', '  ', '!!! ₹ ×', '🧅🧅', '❤️'])('%j has no words', (text) => {
  expect(tokenize(text)).toEqual({ words: [], sizes: [] })
})
