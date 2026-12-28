import { isLinked, prepareConcept, sameWord } from './link'
import { checkLimit, checkOptions } from './options'
import { countConsonants, type Heard, listen, similarity } from './sound'
import { typos } from './spelling'
import { isPacking, type Size, tokenize } from './tokenize'
import {
  EXTRA_FOR_ONE_CONSONANT,
  EXTRA_FOR_TWO_CONSONANTS,
  HIDE_BELOW,
  MEANING_SAME,
  MEANING_SOUND,
  MIN_SIMILARITY,
  PACKING_WEIGHT,
  PRODUCT_SOUND,
  SIZE_PENALTY,
  TEXT_PLURAL,
  TEXT_SAME,
  TEXT_START,
  TYPO_PENALTY,
} from './tuning'
import type { SearchFunction, SearchOptions, SearchResult } from './types'

/** How many neighbouring query words are tried as one word: "kothu malli" is "kothumalli". */
const MAX_JOINED = 3
const DEFAULT_LIMIT = 10
/** Nobody types a longer product search. This keeps a pasted essay from slowing the app. */
const MAX_QUERY_LENGTH = 200

type Match = Pick<SearchResult<unknown>, 'score' | 'via' | 'matched'> & { wordsAfter: number }
/** One searchable word and the products it leads to, by position. */
type Entry = {
  key: string
  label: string
  /** Missing when the word is too short, or is English and must be spelled right. */
  sounds: Heard[] | undefined
  /** Each product, with how many words follow this one in its name. */
  products: Map<number, number>
}

/** Prepares a list of products and returns the function that searches it. */
export function createSearch<T>(products: readonly T[], options: SearchOptions): SearchFunction<T> {
  checkOptions(products, options)
  const items = [...products]
  const { threshold = MIN_SIMILARITY } = options

  /** Words in the products themselves: the text and sound layers. */
  const productWords = new Map<string, Entry>()
  /** Names of the concepts that products are linked to: the meaning layer. */
  const nativeNames = new Map<string, Entry>()
  const englishNames = new Map<string, Entry>()
  const productSizes: Size[][] = []

  const concepts = (options.packs ?? []).flatMap((pack) =>
    pack.concepts.map((concept) => ({
      prepared: prepareConcept(concept),
      english: concept.en,
      native: options.languages.flatMap((language) => concept[language] ?? []),
    })),
  )

  items.forEach((item, product) => {
    const fields = options.keys.flatMap((key) => readField(item, key.split('.'))).map(tokenize)
    const texts = fields.map((field) => field.words)
    productSizes.push(fields.flatMap((field) => field.sizes))
    for (const words of texts) {
      words.forEach((word, i) => {
        addEntry(productWords, word, word, product, words.length - 1 - i, readSounds)
      })
    }
    for (const concept of concepts) {
      if (!isLinked(texts, concept.prepared)) continue
      for (const name of concept.english) {
        // The text and sound layers already cover the words in the product itself.
        if (texts.some((words) => words.includes(name))) continue
        addEntry(englishNames, tokenize(name).words.join(''), name, product, 0)
      }
      for (const name of concept.native) {
        addEntry(nativeNames, tokenize(name).words.join(''), name, product, 0, readSounds)
      }
    }
  })

  /** The best match of one query word for every product it finds. */
  function matchWord(word: string): Map<number, Match> {
    const best = new Map<number, Match>()
    // "2 load" must not find something that sounds like "load".
    const wordSounds = isPacking(word) ? undefined : readSounds(word)

    const offer = (entry: Entry, via: Match['via'], score: number): void => {
      if (score === 0) return
      for (const [product, wordsAfter] of entry.products) {
        const match = { score, via, matched: entry.label, wordsAfter }
        const current = best.get(product)
        if (!current || isBetter(match, current)) best.set(product, match)
      }
    }
    const soundsLike = (entry: Entry): number => {
      if (!wordSounds || !entry.sounds) return 0
      const score = similarity(wordSounds, entry.sounds)
      return score >= minSimilarity(wordSounds, entry.sounds, threshold) ? score : 0
    }

    for (const entry of productWords.values()) {
      offer(entry, 'text', textScore(word, entry.key))
      offer(entry, 'sound', soundsLike(entry) * PRODUCT_SOUND)
    }
    for (const entry of nativeNames.values()) {
      offer(entry, 'meaning', word === entry.key ? MEANING_SAME : soundsLike(entry) * MEANING_SOUND)
    }
    for (const entry of englishNames.values()) {
      offer(entry, 'meaning', englishScore(word, entry.key))
    }
    return best
  }

  return (query, { limit = DEFAULT_LIMIT } = {}) => {
    checkLimit(limit)
    if (typeof query !== 'string') return []
    const { words, sizes } = tokenize(query.slice(0, MAX_QUERY_LENGTH))

    // found[end][length - 1] holds the matches of the `length` words that stop before `end`.
    const found: Map<number, Match>[][] = [[]]
    const candidates = new Set<number>()
    for (let end = 1; end <= words.length; end++) {
      const row: Map<number, Match>[] = []
      for (let length = 1; length <= Math.min(MAX_JOINED, end); length++) {
        const matches = matchWord(words.slice(end - length, end).join(''))
        for (const product of matches.keys()) candidates.add(product)
        row.push(matches)
      }
      found.push(row)
    }

    // Packing words hardly count, unless there is nothing else in the query.
    const weights = words.map((word) => (isPacking(word) ? PACKING_WEIGHT : 1))
    const ranked: (Match & { product: number })[] = []
    for (const product of candidates) {
      const match = combine(found, weights, product)
      if (!match) continue
      const penalty = SIZE_PENALTY * (1 - sizeFit(sizes, productSizes[product] ?? []))
      ranked.push({ ...match, product, score: match.score * (1 - penalty) })
    }
    // In English the last word names the thing: "copper wire" is a wire, "wire nail" is a nail.
    // Full ties keep the order of the catalogue.
    ranked.sort((a, b) => b.score - a.score || a.wordsAfter - b.wordsAfter || a.product - b.product)

    const lowest = (ranked[0]?.score ?? 0) * HIDE_BELOW
    return ranked
      .filter((match) => match.score >= lowest)
      .slice(0, limit)
      .map(({ product, score, via, matched }) => ({
        item: items[product] as T,
        score,
        via,
        matched,
      }))
  }
}

/** Reads a field by its path. Lists are read item by item, so `tags` and `variants.name` work. */
function readField(value: unknown, path: readonly string[]): string[] {
  if (value === null || value === undefined) return []
  if (Array.isArray(value)) return value.flatMap((part) => readField(part, path))
  const [key, ...rest] = path
  if (key !== undefined) {
    return typeof value === 'object' ? readField((value as Record<string, unknown>)[key], rest) : []
  }
  return typeof value === 'string' || typeof value === 'number' ? [String(value)] : []
}

function addEntry(
  entries: Map<string, Entry>,
  key: string,
  label: string,
  product: number,
  wordsAfter: number,
  read?: (word: string) => Heard[] | undefined,
): void {
  if (!key) return
  let entry = entries.get(key)
  if (!entry) {
    entry = { key, label, sounds: read?.(key), products: new Map() }
    entries.set(key, entry)
  }
  entry.products.set(product, Math.min(wordsAfter, entry.products.get(product) ?? wordsAfter))
}

/**
 * The sounds of a word, or nothing when it must match as text. That is for very short words, and
 * for English letters without a vowel: TMT and PVC are read letter by letter, so their "sounds"
 * mean nothing. Missing vowels cost little, so TMT would be close to టమాటా (tomato).
 */
function readSounds(word: string): Heard[] | undefined {
  if (/^([a-z]{1,2}|[b-df-hj-np-tv-z]+)$/.test(word)) return undefined
  const found = listen(word)
  return found.length > 1 ? found : undefined
}

function minSimilarity(a: readonly Heard[], b: readonly Heard[], threshold: number): number {
  const consonants = Math.min(countConsonants(a), countConsonants(b))
  if (consonants > 2) return threshold
  const extra = consonants === 2 ? EXTRA_FOR_TWO_CONSONANTS : EXTRA_FOR_ONE_CONSONANT
  // The same sounds always match, however strict the shop is.
  return Math.min(1, threshold + extra)
}

/** English pack names need the right spelling. By sound, "cricket" is close to "aggregate". */
function englishScore(query: string, name: string): number {
  if (sameWord(query, name)) return MEANING_SAME
  const count = typos(query, name)
  return count === undefined ? 0 : MEANING_SOUND - count * TYPO_PENALTY
}

function isBetter(a: Match, b: Match): boolean {
  return a.score > b.score || (a.score === b.score && a.wordsAfter < b.wordsAfter)
}

function textScore(query: string, word: string): number {
  if (query === word) return TEXT_SAME
  if (sameWord(query, word)) return TEXT_PLURAL
  if (query.length < 2 || !word.startsWith(query)) return 0
  // The more of the word is typed, the better: "oni" is closer to "onion" than "on".
  return TEXT_START + (TEXT_PLURAL - TEXT_START) * (query.length / word.length)
}

/**
 * Finds the best way to split the query into single and joined words for one product.
 * The score is the weighted average over the query words, so matching more of them ranks higher.
 */
function combine(
  found: readonly Map<number, Match>[][],
  weights: readonly number[],
  product: number,
): Match | undefined {
  type Step = { total: number; top: Match | undefined }
  const steps: Step[] = [{ total: 0, top: undefined }]

  for (let end = 1; end < found.length; end++) {
    let best = steps[end - 1] as Step // this word matches nothing
    found[end]?.forEach((matches, index) => {
      const match = matches.get(product)
      if (!match) return
      const length = index + 1
      const before = steps[end - length] as Step
      const weight = weights.slice(end - length, end).reduce((sum, one) => sum + one, 0)
      const total = before.total + match.score * weight
      if (total > best.total) best = { total, top: stronger(before.top, match) }
    })
    steps.push(best)
  }

  const { total, top } = steps[steps.length - 1] as Step
  return top && { ...top, score: total / weights.reduce((sum, one) => sum + one, 0) }
}

/** The match to show as the reason. On a tie, the longer word says more. */
function stronger(a: Match | undefined, b: Match): Match {
  if (!a || b.score > a.score) return b
  return b.score === a.score && b.matched.length > a.matched.length ? b : a
}

/** How well the sizes fit, from 0 to 1. A number without its unit counts half. */
function sizeFit(wanted: readonly Size[], offered: readonly Size[]): number {
  if (wanted.length === 0) return 1
  const fits = wanted.map((size) => {
    const same = offered.filter((other) => Number(other.amount) === Number(size.amount))
    if (same.length === 0) return 0
    return !size.unit || same.some((other) => other.unit === size.unit) ? 1 : 0.5
  })
  return fits.reduce<number>((sum, fit) => sum + fit, 0) / wanted.length
}
