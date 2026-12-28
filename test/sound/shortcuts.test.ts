import { expect, test } from 'vitest'
import added from '../../bench/queries.json'
import products from '../../prototype/products.json'
import blind from '../../prototype/queries-blind.json'
import dev from '../../prototype/queries-dev.json'
import { construction } from '../../src/packs/construction'
import { grocery } from '../../src/packs/grocery'
import { listen, prepare, similarity } from '../../src/sound'
import { tokenize } from '../../src/tokenize'
import { similarity as plainSimilarity } from '../reference/distance'

const read = (texts: string[]) =>
  [...new Set(texts.flatMap((text) => tokenize(text).words))].map((word) => {
    const heard = listen(word)
    return { word, heard, ready: prepare(heard) }
  })

const concepts = [...grocery.concepts, ...construction.concepts]
// Both shops: the 29 products, and one product for each concept, with all their pack names.
const targets = read([
  ...products.map((product) => product.name),
  ...concepts.flatMap(({ id: _id, not: _not, ...names }) => Object.values(names).flat()),
])
const queries = read([
  ...[...dev.regional, ...added.english, ...blind].map(({ q }) => q),
  ...dev.unrelated,
  ...added.unrelatedTune,
  ...added.unrelatedHeldOut,
])

// Skipping words early must never change a result, only the time it takes.
test('the shortcuts give exactly the same scores as the plain comparison', () => {
  const different: string[] = []
  for (const a of queries) {
    for (const b of targets) {
      const plain = plainSimilarity(a.heard, b.heard)
      for (const least of [0, 0.86, 0.92]) {
        const expected = plain >= least ? plain : 0
        if (similarity(a.ready, b.ready, least) !== expected) different.push(`${a.word} ${b.word}`)
      }
    }
  }
  expect(queries.length * targets.length).toBeGreaterThan(300_000)
  expect(different).toEqual([])
}, 30_000)
