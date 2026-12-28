import { describe, expect, test } from 'vitest'
import added from '../bench/queries.json'
import products from '../prototype/products.json'
import dev from '../prototype/queries-dev.json'
import { createSearch, type LanguageCode } from '../src'
import { construction } from '../src/packs/construction'
import { grocery } from '../src/packs/grocery'

// The Phase 3 targets. Never lower a number to make this pass.
const languages: LanguageCode[] = ['ta', 'hi', 'mr', 'te', 'kn', 'ml', 'bn', 'gu']
const search = createSearch(products, {
  keys: ['name'],
  languages,
  packs: [grocery, construction],
})
const wrong = (queries: { q: string; id: number }[]) =>
  queries.filter(({ q, id }) => search(q)[0]?.item.id !== id).map(({ q }) => q)

/**
 * Known limits: these sound like a real word in a way no general rule can tell apart.
 * charger is ശർക്കര (jaggery), bandage is బెండకాయ (okra).
 */
const KNOWN_LIMITS = ['charger', 'bandage']

describe('accuracy with all 8 pack languages', () => {
  test('at least 103 of the 108 dev queries put the right product first', () => {
    expect(dev.regional).toHaveLength(108)
    expect(108 - wrong(dev.regional).length).toBeGreaterThanOrEqual(103)
  })

  test('every English query puts the right product first', () => {
    expect(wrong(added.english)).toEqual([])
  })

  test('at least 95% of unrelated words return nothing', () => {
    const words = [...dev.unrelated, ...added.unrelatedTune, ...added.unrelatedHeldOut]
    const quiet = words.filter((q) => search(q).length === 0)
    expect(quiet.length / words.length).toBeGreaterThanOrEqual(0.95)
  })

  test('in the words used for tuning, only the known limits find something', () => {
    const words = [...dev.unrelated, ...added.unrelatedTune]
    expect(words.filter((q) => search(q).length > 0)).toEqual(KNOWN_LIMITS)
  })

  // One product for every concept of both packs. Never raise these numbers.
  test.each([
    { name: 'all 8 languages', languages, most: 19 },
    { name: 'ta and hi', languages: ['ta', 'hi'] as LanguageCode[], most: 12 },
  ])('large shop, $name: at most $most unrelated words find something wrong', (shop) => {
    const concepts = [...grocery.concepts, ...construction.concepts]
    const names = concepts.flatMap((concept) => concept.en)
    const find = createSearch(
      concepts.map((concept) => ({ name: concept.en[0] })),
      { keys: ['name'], languages: shop.languages, packs: [grocery, construction] },
    )
    const words = [...dev.unrelated, ...added.unrelatedTune, ...added.unrelatedHeldOut]
    expect(words).toHaveLength(108)
    // "bucket" is a product here, so it isn't unrelated.
    const wrongWords = words.filter(
      (q) => !names.includes(q) && find(q).some((result) => result.via !== 'text'),
    )
    expect(wrongWords.length).toBeLessThanOrEqual(shop.most)
  })

  test.each(['reti', 'manal'])('%s finds M-Sand first', (query) => {
    expect(search(query)[0]?.item.name).toBe('M-Sand (1 unit)')
  })
})
