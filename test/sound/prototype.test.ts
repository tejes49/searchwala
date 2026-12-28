import { expect, test } from 'vitest'
import pack from '../../prototype/pack.json'
import products from '../../prototype/products.json'
import blind from '../../prototype/queries-blind.json'
import dev from '../../prototype/queries-dev.json'
// @ts-expect-error the prototype is plain JavaScript without types
import * as prototype from '../../prototype/sound.mjs'
import { sounds } from '../../src/sound'

/** Words where the port is meant to differ from the prototype, and why. */
const DELIBERATE: Record<string, { sounds: string; reason: string }> = {
  സിമന്റ്: { sounds: 'S i M a N T', reason: 'Malayalam ന്റ is said "nt", not "nr"' },
}

/**
 * A y between two vowels now starts a syllable: ven-ga-yam, not ven-gay-am. The prototype read
 * "ay" and "ey" as e there and lost the y. That made kayaru (கயிறு) and theyila (தேயிலை) fail.
 */
const Y_BETWEEN_VOWELS = /[ae]y[aeiou]/i

const split = (phrases: string[]) => [
  ...new Set(phrases.flatMap((phrase) => [phrase, ...phrase.split(/\s+/)])),
]
const catalogue = split([
  ...pack.flatMap(({ id: _id, ...names }) => Object.values(names).flat()),
  ...products.map((product) => product.name),
])
const queries = split([
  ...dev.regional.map((query) => query.q),
  ...dev.unrelated,
  ...blind.map((query) => query.q),
])
const words = [...new Set([...catalogue, ...queries])]

test('every prototype word gives the same sounds, except the listed ones', () => {
  expect(words.length).toBeGreaterThan(400)
  const different = words
    .filter((word) => !Y_BETWEEN_VOWELS.test(word))
    .filter((word) => sounds(word).join() !== prototype.sounds(word).join())
  expect(different).toEqual(Object.keys(DELIBERATE))
  for (const word of different) expect(sounds(word).join(' ')).toBe(DELIBERATE[word]?.sounds)
})
