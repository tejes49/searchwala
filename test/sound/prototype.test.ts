import { expect, test } from 'vitest'
import pack from '../../prototype/pack.json'
import products from '../../prototype/products.json'
import blind from '../../prototype/queries-blind.json'
import dev from '../../prototype/queries-dev.json'
// @ts-expect-error the prototype is plain JavaScript without types
import * as prototype from '../../prototype/sound.mjs'
import { type Sound, similarity, sounds } from '../../src/sound'

/** Words where the port is meant to differ from the prototype, and why. */
const DELIBERATE: Record<string, { sounds: string; reason: string }> = {
  സിമന്റ്: { sounds: 'S i M a N T', reason: 'Malayalam ന്റ is said "nt", not "nr"' },
}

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
  const different = words.filter((word) => sounds(word).join() !== prototype.sounds(word).join())
  expect(different).toEqual(Object.keys(DELIBERATE))
  for (const word of different) expect(sounds(word).join(' ')).toBe(DELIBERATE[word]?.sounds)
})

test('every query scores the same against every catalogue word', () => {
  // Uses the prototype's sounds for both, so only the comparison itself is tested here.
  const read = (list: string[]): Sound[][] =>
    list.map((word) => prototype.sounds(word)).filter((found) => found.length > 0)
  const targets = read(catalogue)
  let largestGap = 0
  for (const a of read(queries)) {
    for (const b of targets) {
      largestGap = Math.max(largestGap, Math.abs(similarity(a, b) - prototype.similar(a, b)))
    }
  }
  expect(largestGap).toBeLessThan(1e-9)
})
