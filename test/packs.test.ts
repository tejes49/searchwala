import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite reads the file as text
import reviewFile from '../packs/REVIEW.md?raw'
import { createSearch, type LanguageCode } from '../src'
import { construction } from '../src/packs/construction'
import { grocery } from '../src/packs/grocery'
import spellings from './tamil-spellings.json'

const SCRIPTS: Record<LanguageCode, RegExp> = {
  ta: /^[\u0b80-\u0bff ]+$/,
  hi: /^[\u0900-\u097f ]+$/,
  mr: /^[\u0900-\u097f ]+$/,
  te: /^[\u0c00-\u0c7f ]+$/,
  kn: /^[\u0c80-\u0cff ]+$/,
  ml: /^[\u0d00-\u0d7f ]+$/,
  bn: /^[\u0980-\u09ff ]+$/,
  gu: /^[\u0a80-\u0aff ]+$/,
  pa: /^[\u0a00-\u0a7f ]+$/,
  or: /^[\u0b00-\u0b7f ]+$/,
}
const LANGUAGES = Object.keys(SCRIPTS) as LanguageCode[]

/** Words that really do name two things. Both products are found. */
const KNOWN_CLASHES: Record<string, string[]> = {
  குழாய்: ['pipe', 'tap'],
}

/** Spellings people do type that score just under the cut-off. For Phase 3; remove when fixed. */
const KNOWN_MISSES = [
  'kayaru (rope) found nothing',
  'nei (ghee) found nothing',
  'ney (ghee) found nothing',
  'theyila (tea) found nothing',
]

describe.each([construction, grocery])('$name pack', (pack) => {
  test('no duplicate ids', () => {
    const ids = pack.concepts.map((concept) => concept.id)
    expect(ids).toEqual([...new Set(ids)])
  })

  test('every concept has an English name and at least one other name', () => {
    for (const concept of pack.concepts) {
      expect(concept.en.length, concept.id).toBeGreaterThan(0)
      for (const name of [...concept.en, ...(concept.not ?? [])]) expect(name).toMatch(/^[a-z ]+$/)
      expect(
        LANGUAGES.some((language) => concept[language]?.length),
        concept.id,
      ).toBe(true)
    }
  })

  test('every word is in the script of its language', () => {
    for (const concept of pack.concepts) {
      for (const language of LANGUAGES) {
        for (const word of concept[language] ?? []) {
          expect(word, `${concept.id} ${language}`).toMatch(SCRIPTS[language])
          expect(word).toBe(word.normalize('NFC').trim())
        }
      }
    }
  })

  test('no two concepts share a word, except the known clashes', () => {
    const owners = new Map<string, Set<string>>()
    for (const concept of pack.concepts) {
      for (const word of [
        ...concept.en,
        ...LANGUAGES.flatMap((language) => concept[language] ?? []),
      ]) {
        owners.set(word, (owners.get(word) ?? new Set()).add(concept.id))
      }
    }
    for (const [word, ids] of owners) {
      if (ids.size > 1) expect([...ids], word).toEqual(KNOWN_CLASHES[word])
    }
  })

  test('REVIEW.md lists every word once, and nothing else (npm run review)', () => {
    const listed = (reviewFile as string)
      .split('\n## ')
      .filter((section) => section.startsWith(`${pack.name}:`))
      .flatMap((section) => section.split('\n').slice(4))
      .filter((line) => line.startsWith('| '))
      .map((line) => line.split('|').slice(1, 4))
    const words = pack.concepts.flatMap((concept) =>
      LANGUAGES.flatMap((language) => (concept[language] ?? []).map((word) => [concept.id, word])),
    )
    const sorted = (rows: string[][]) =>
      rows
        .map((row) =>
          row
            .join('|')
            .replace(/ *\| */, '|')
            .trim(),
        )
        .sort()
    expect(sorted(listed.map((cells) => cells.slice(0, 2)))).toEqual(sorted(words))
    for (const cells of listed) {
      expect(cells[2]?.trim()).toMatch(/^(checked|not checked by a native speaker)$/)
    }
  })

  // One product per concept. The right one must score as high as anything else in the pack.
  test('people find every Tamil word by typing it in English letters', () => {
    const products = pack.concepts.map((concept) => ({ id: concept.id, name: concept.en[0] ?? '' }))
    const search = createSearch(products, { keys: ['name'], languages: ['ta'], packs: [pack] })
    const typed: Record<string, string[]> = spellings[pack.name as keyof typeof spellings]
    const missed: string[] = []
    for (const concept of pack.concepts) {
      for (const word of concept.ta ?? []) {
        expect(typed[word], word).toBeDefined()
        for (const spelling of typed[word] ?? []) {
          const results = search(spelling, { limit: 100 })
          const right = results.find((result) => result.item.id === concept.id)
          if (!right || right.score < (results[0]?.score ?? 0)) {
            missed.push(`${spelling} (${concept.id}) found ${results[0]?.item.id ?? 'nothing'}`)
          }
        }
      }
    }
    const known = KNOWN_MISSES.filter((miss) =>
      pack.concepts.some(({ id }) => miss.includes(`(${id})`)),
    )
    expect(missed.sort()).toEqual(known)
  })
})

describe('English words with two meanings', () => {
  const finds = (query: string, name: string) =>
    createSearch([{ name }], {
      keys: ['name'],
      languages: ['ta', 'hi'],
      packs: [construction, grocery],
    })(query).length > 0

  test.each([
    // Tamil word, products it must find, products it must not find
    [
      'சுண்ணாம்பு',
      ['White Lime Powder 5 kg', 'Slaked Lime'],
      ['Fresh Lime', 'Lime Juice 1 L', 'Lime Pickle'],
    ],
    ['எலுமிச்சை', ['Fresh Lime', 'Lemon 6 pcs'], ['White Lime Powder 5 kg', 'Lemon Grass']],
    ['ஆணி', ['Wire Nail 3 inch'], ['Nail Polish Red', 'Nail Cutter', 'Nail Paint']],
    ['டைல்ஸ்', ['Floor Tiles 2x2'], ['Tile Cleaner 1 L', 'Tile Adhesive', 'Clay Roof Tile']],
    ['ஓடு', ['Clay Roof Tile'], ['Floor Tiles 2x2']],
    ['ஒயர்', ['Copper Wire 90 m'], ['Wire Nail 3 inch', 'Binding Wire 1 kg', 'Barbed Wire']],
    ['கட்டு கம்பி', ['Binding Wire 1 kg'], ['Copper Wire 90 m']],
    ['மணல்', ['River Sand', 'M-Sand', 'P Sand'], ['Sand Paper 80 grit', 'Leather Sandal']],
    ['பெயிண்ட்', ['Wall Paint 20 L'], []],
    ['கண்ணாடி', ['Window Glass 5 mm'], ['Drinking Glass Set', 'Glass Bottle']],
    ['போல்ட்', ['Hex Bolt 10 mm'], []],
    ['மிளகு', ['Black Pepper 100 g'], ['Bell Pepper', 'Pepper Spray']],
    ['வெண்ணெய்', ['Salted Butter 100 g'], ['Butter Milk', 'Peanut Butter']],
    ['பால்', ['Full Cream Milk'], ['Butter Milk 200 ml']],
    ['உருளைக்கிழங்கு', ['Potato 1 kg'], ['Sweet Potato 1 kg']],
    ['ஆப்பிள்', ['Royal Apple'], ['Custard Apple']],
    ['கல்', ['Granite Stone'], ['Stone Flower 50 g']],
  ])('%s', (query, right, wrong) => {
    for (const name of right) expect(finds(query, name), name).toBe(true)
    for (const name of wrong) expect(finds(query, name), name).toBe(false)
  })

  // These Tamil words are the English words themselves, so the product's own text still sounds the
  // same. The `not` list only stops the pack from vouching for the match.
  test.each([
    ['பெயிண்ட்', 'Nail Paint'],
    ['பெயிண்ட்', 'Paint Thinner'],
    ['போல்ட்', 'Tower Bolt 6 inch'],
  ])('%s finds "%s" by sound only', (query, name) => {
    const search = createSearch([{ name }], {
      keys: ['name'],
      languages: ['ta', 'hi'],
      packs: [construction, grocery],
    })
    expect(search(query).map((result) => result.via)).toEqual(['sound'])
  })
})
