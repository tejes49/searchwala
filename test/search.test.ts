import { describe, expect, expectTypeOf, test } from 'vitest'
import products from '../prototype/products.json'
import { createSearch, type Pack } from '../src'
import { construction } from '../src/packs/construction'
import { grocery } from '../src/packs/grocery'

const packs = [grocery, construction]
const search = createSearch(products, { keys: ['name'], languages: ['ta', 'hi', 'mr'], packs })
const first = (query: string) => search(query)[0]
const named = (...names: string[]) => names.map((name) => ({ name }))

describe('layers', () => {
  test.each([
    ['onion', 'Fresh Onion 1 kg', 'text', 'onion'],
    ['onions', 'Fresh Onion 1 kg', 'text', 'onion'],
    ['oni', 'Fresh Onion 1 kg', 'text', 'onion'],
    ['vengaayam', 'Fresh Onion 1 kg', 'meaning', 'வெங்காயம்'],
    ['வெங்காயம்', 'Fresh Onion 1 kg', 'meaning', 'வெங்காயம்'],
    ['pyaaz', 'Fresh Onion 1 kg', 'meaning', 'प्याज'],
    ['kanda', 'Fresh Onion 1 kg', 'meaning', 'कांदा'],
    ['sakkarai', 'White Sugar 1 kg', 'meaning', 'சக்கரை'],
    ['koppar', 'Copper Wire 90 m', 'sound', 'copper'],
  ])('%s finds %s by %s', (query, name, via, matched) => {
    expect(first(query)).toMatchObject({ item: { name }, via, matched })
  })

  test('sound works without any pack', () => {
    const plain = createSearch(products, { keys: ['name'], languages: [] })
    expect(plain('simint')[0]).toMatchObject({ item: { id: 21 }, via: 'sound', matched: 'cement' })
    expect(plain('vengaayam')).toEqual([])
  })

  test('text beats meaning, and meaning beats sound', () => {
    const scores = ['onion', 'வெங்காயம்', 'vengaayam', 'koppar'].map((q) => first(q)?.score ?? 0)
    expect(scores).toEqual([...scores].sort((a, b) => b - a))
    expect(new Set(scores).size).toBe(4)
  })

  test('only the chosen languages answer', () => {
    const tamil = createSearch(products, { keys: ['name'], languages: ['ta'], packs })
    expect(tamil('vengaayam')).toHaveLength(1)
    expect(tamil('kanda')).toEqual([])
  })
})

describe('concept linking', () => {
  const linked = (query: string, ...names: string[]) =>
    createSearch(named(...names), { keys: ['name'], languages: ['ta', 'hi'], packs })(query).map(
      (result) => result.item.name,
    )

  test('links whole words only', () => {
    expect(linked('மணல்', 'Leather Sandal', 'River Sand')).toEqual(['River Sand'])
  })

  test('links simple plurals', () => {
    expect(linked('மிளகாய்', 'Red Chillies')).toEqual(['Red Chillies'])
    expect(linked('தக்காளி', 'Tomatoes')).toEqual(['Tomatoes'])
  })

  test('links names of several words only when they are side by side', () => {
    expect(linked('கம்பி', 'Steel Rods 12 mm', 'Rod for Steel Curtain')).toEqual([
      'Steel Rods 12 mm',
    ])
  })

  test('the `not` list stops a link', () => {
    expect(linked('ஆணி', 'Nail Polish Red', 'Nail 3 inch')).toEqual(['Nail 3 inch'])
  })

  test('a product named in an Indian script answers to English and other languages', () => {
    expect(linked('onion', 'வெங்காயம் 1 kg')).toHaveLength(1)
    expect(linked('pyaaz', 'வெங்காயம் 1 kg')).toHaveLength(1)
  })

  test('other English names in the concept work', () => {
    const pack: Pack = { name: 'test', concepts: [{ id: 'brinjal', en: ['brinjal', 'eggplant'] }] }
    const find = createSearch(named('Eggplant'), { keys: ['name'], languages: [], packs: [pack] })
    expect(find('brinjal')[0]).toMatchObject({ via: 'meaning', matched: 'brinjal' })
  })
})

describe('letters without vowels are read one by one', () => {
  const find = createSearch(named('TMT Bar', 'PVC Pipe', 'OPC Cement', 'Tomato'), {
    keys: ['name'],
    languages: ['ta', 'te'],
    packs,
  })

  test.each(['tamaata', 'tamatta'])('%s finds only the tomato', (query) => {
    expect(find(query).map((result) => result.item.name)).toEqual(['Tomato'])
  })

  test('paavakkai does not find PVC', () => {
    expect(find('paavakkai')).toEqual([])
  })

  test.each(['tmt', 'pvc', 'opc'])('%s still matches as text', (query) => {
    expect(find(query)).toHaveLength(1)
    expect(find(query)[0]).toMatchObject({ via: 'text', matched: query, score: 1 })
  })
})

describe('English pack names', () => {
  const find = createSearch(named('Gravel 20 mm', 'வெங்காயம்'), {
    keys: ['name'],
    languages: [],
    packs,
  })

  test.each(['aggregate', 'agregate', 'aggregates', 'agregrate'])('%s is close enough', (query) => {
    expect(find(query)[0]).toMatchObject({ via: 'meaning', matched: 'aggregate' })
  })

  test('a word that only sounds alike is not', () => {
    expect(find('cricket')).toEqual([])
  })

  test('typos: onoin and onin find onion, union does not', () => {
    expect(find('onoin')).toHaveLength(1)
    expect(find('onin')).toHaveLength(1)
    expect(find('union')).toEqual([])
  })
})

describe('two swapped letters in an English product name', () => {
  test.each([
    ['onoin', 'Fresh Onion 1 kg', 'onion'],
    ['cemnet', 'OPC 53 Cement 50 kg', 'cement'],
    ['tomtao', 'Country Tomato 500 g', 'tomato'],
  ])('%s finds %s', (query, name, matched) => {
    expect(first(query)).toMatchObject({ item: { name }, via: 'sound', matched })
    expect(first(query)?.score).toBeCloseTo(0.91)
  })

  test('the right spelling still scores higher', () => {
    expect(first('onion')?.score).toBeGreaterThan(first('onoin')?.score ?? 1)
  })

  test('a word in an Indian script gets no such help', () => {
    const find = createSearch(named('மணல்'), { keys: ['name'], languages: ['ta'], packs })
    expect(find('மணல்')).toHaveLength(1)
    expect(find('மலண்')).toEqual([])
  })
})

describe('several words', () => {
  test.each([
    ['red brick', 20],
    ['pachai milagai', 16],
    ['vengayam 1 kg', 0],
    ['12mm kambi', 22],
    ['kothamalli', 4],
    ['kothu malli', 4],
  ])('%s', (query, id) => {
    expect(first(query)?.item.id).toBe(id)
  })

  test('matching more of the words ranks higher', () => {
    const find = createSearch(named('Red Paint', 'Clay Brick', 'Red Brick'), {
      keys: ['name'],
      languages: [],
    })
    expect(find('red brick')[0]?.item.name).toBe('Red Brick')
    // Products matching only one of the words are too far below to show.
    expect(find('red brick')).toHaveLength(1)
    expect(find('green brick')).toHaveLength(2)
  })

  test('packing words do not lower the score', () => {
    const plain = first('vengayam')?.score ?? 0
    for (const query of [
      '5 load vengayam',
      'vengayam 2 moota',
      'vengayam 3 box',
      '1 ton vengayam',
    ]) {
      expect(first(query)?.item.id, query).toBe(0)
      expect(first(query)?.score, query).toBeGreaterThan(plain - 0.06)
    }
    expect(first('vengayam 2 moota')?.score).toBeGreaterThan(plain - 0.03)
  })

  test('packing words count inside product and pack names', () => {
    const find = createSearch(
      named('Steel Rod 12 mm', 'Binding Wire 1 kg', 'Roofing Nail', 'Roofing Sheet'),
      { keys: ['name'], languages: ['ta'], packs },
    )
    expect(find('kattu kambi')[0]?.item.name).toBe('Binding Wire 1 kg')
    expect(find('roofing sheet')[0]?.item.name).toBe('Roofing Sheet')
    expect(find('sheet')[0]?.item.name).toBe('Roofing Sheet')
  })

  test('packing words never match by sound', () => {
    const find = createSearch(named('Egg'), { keys: ['name'], languages: ['ta'], packs })
    expect(find('muttai')).toHaveLength(1)
    expect(find('moota')).toEqual([])
  })

  test('the last word names the thing, so it wins a tie', () => {
    const find = createSearch(named('Wire Nail', 'Copper Wire'), { keys: ['name'], languages: [] })
    expect(find('wire')[0]?.item.name).toBe('Copper Wire')
    expect(find('nail')[0]?.item.name).toBe('Wire Nail')
  })

  test('sizes adjust the ranking', () => {
    const find = createSearch(named('Steel Rod 8 mm', 'Steel Rod 12 inch', 'Steel Rod 12 mm'), {
      keys: ['name'],
      languages: ['ta'],
      packs,
    })
    expect(find('12mm kambi').map((result) => result.item.name)).toEqual([
      'Steel Rod 12 mm',
      'Steel Rod 12 inch',
      'Steel Rod 8 mm',
    ])
  })

  test.each(['1 kg', '1kg', '12', '500 g', 'kg'])('%s alone finds nothing', (query) => {
    expect(search(query)).toEqual([])
  })
})

describe('customer input never throws', () => {
  test.each(['', '   ', '!!!', '🧅', '\ud83e', '\u0bcd', 'constructor', '__proto__', '((', '\\'])(
    '%j finds nothing',
    (query) => {
      expect(search(query)).toEqual([])
    },
  )

  test('very long input', () => {
    expect(() => search('vengayam '.repeat(10_000))).not.toThrow()
    expect(() => search('a'.repeat(100_000))).not.toThrow()
  })

  test('missing input', () => {
    expect(search(undefined as unknown as string)).toEqual([])
  })
})

describe('options', () => {
  test('keys read dot paths, lists and missing fields', () => {
    const items = [
      { info: { name: 'Onion' }, tags: ['fresh', 'pink'], variants: [{ size: 'jumbo' }] },
      { info: null, tags: [] },
    ]
    const find = createSearch(items, {
      keys: ['info.name', 'tags', 'variants.size'],
      languages: [],
    })
    for (const query of ['onion', 'pink', 'jumbo']) expect(find(query)).toHaveLength(1)
  })

  test('limit, with 10 as the default', () => {
    const find = createSearch(
      Array.from({ length: 20 }, () => ({ name: 'Onion' })),
      { keys: ['name'], languages: [] },
    )
    expect(find('onion')).toHaveLength(10)
    expect(find('onion', { limit: 3 })).toHaveLength(3)
    expect(() => find('onion', { limit: 0 })).toThrow('`limit` must be 1 or more')
  })

  test('threshold makes matching by sound stricter', () => {
    const make = (threshold: number) =>
      createSearch(products, { keys: ['name'], languages: ['ta'], packs, threshold })
    expect(make(0.86)('chengal')).toHaveLength(1)
    expect(make(0.86)('simint')).toHaveLength(1)
    expect(make(1)('simint')).toEqual([])
    // Text, and words with exactly the same sounds, still match.
    expect(make(1)('onion')).toHaveLength(1)
    expect(make(1)('vengaayam')).toHaveLength(1)
    for (const wrong of [0, 1.2, Number.NaN]) {
      expect(() => make(wrong)).toThrow('`threshold` must be above 0')
    }
  })

  test('full ties keep the order of the catalogue', () => {
    const find = createSearch(named('Red Onion', 'Pink Onion', 'Big Onion'), {
      keys: ['name'],
      languages: [],
    })
    expect(find('onion').map((result) => result.item.name)).toEqual([
      'Red Onion',
      'Pink Onion',
      'Big Onion',
    ])
  })

  test('results keep the type of the products', () => {
    expectTypeOf(search('onion')[0]?.item).toEqualTypeOf<(typeof products)[number] | undefined>()
  })

  test('scores are between 0 and 1, best first', () => {
    for (const query of ['red brick', 'manal', 'vengayam 1 kg', 'green']) {
      const scores = search(query).map((result) => result.score)
      expect(scores).toEqual([...scores].sort((a, b) => b - a))
      for (const score of scores) expect(score > 0 && score <= 1).toBe(true)
    }
  })

  test('bad options say how to fix them', () => {
    const make = (options: unknown) => () => createSearch(products, options as never)
    expect(make({ keys: [], languages: [] })).toThrow("keys: ['name']")
    expect(make({ keys: ['name'], languages: ['xx'] })).toThrow('unknown language "xx". Use one of')
    expect(make({ keys: ['name'] })).toThrow("languages: ['ta', 'hi']")
    expect(make({ keys: ['name'], languages: [], packs: ['grocery'] })).toThrow('packs: [grocery]')
    expect(make(undefined)).toThrow('keys')
    expect(() => createSearch({} as never, { keys: ['name'], languages: [] })).toThrow('array')
  })
})
