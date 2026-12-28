import { isLinked, prepareConcept, sameWord } from './link'
import { checkLimit, checkOptions } from './options'
import { type Sound, similarity, sounds } from './sound'
import { type Size, tokenize } from './tokenize'
import type { SearchFunction, SearchOptions, SearchResult } from './types'

// The layers, strongest first. An exact word always beats a word that only sounds the same.
const TEXT_SAME = 1
const TEXT_PLURAL = 0.99
const TEXT_START = 0.9
const MEANING_SAME = 0.99
const MEANING_SOUND = 0.98
const PRODUCT_SOUND = 0.95

/** A match by sound must score at least this much, after its layer's weight. */
const MIN_MEANING = 0.84
const MIN_SOUND = 0.84 * PRODUCT_SOUND
/** Taken off when none of the sizes in the query fit the product. */
const SIZE_PENALTY = 0.05
/** How many neighbouring query words are tried as one word: "kothu malli" is "kothumalli". */
const MAX_JOINED = 3
const DEFAULT_LIMIT = 10
/** Nobody types a longer product search. This keeps a pasted essay from slowing the app. */
const MAX_QUERY_LENGTH = 200

type Match = Pick<SearchResult<unknown>, 'score' | 'via' | 'matched'>
/** One searchable word and the products it leads to, by position. */
type Entry = { key: string; label: string; sounds: Sound[] | undefined; products: Set<number> }

/** Prepares a list of products and returns the function that searches it. */
export function createSearch<T>(products: readonly T[], options: SearchOptions): SearchFunction<T> {
  checkOptions(products, options)
  const items = [...products]

  /** Words in the products themselves: the text and sound layers. */
  const productWords = new Map<string, Entry>()
  /** Names of the concepts that products are linked to: the meaning layer. */
  const conceptNames = new Map<string, Entry>()
  const productSizes: Size[][] = []

  const concepts = (options.packs ?? []).flatMap((pack) =>
    pack.concepts.map((concept) => ({
      prepared: prepareConcept(concept),
      names: [...concept.en, ...options.languages.flatMap((language) => concept[language] ?? [])],
    })),
  )

  items.forEach((item, product) => {
    const fields = options.keys.flatMap((key) => readField(item, key.split('.'))).map(tokenize)
    const texts = fields.map((field) => field.words)
    productSizes.push(fields.flatMap((field) => field.sizes))
    for (const word of texts.flat()) addEntry(productWords, word, word, product)
    for (const concept of concepts) {
      if (!isLinked(texts, concept.prepared)) continue
      for (const name of concept.names) {
        // The text and sound layers already cover the words in the product itself.
        if (texts.some((words) => words.includes(name))) continue
        addEntry(conceptNames, tokenize(name).words.join(''), name, product)
      }
    }
  })

  /** The best match of one query word for every product it finds. */
  function matchWord(word: string): Map<number, Match> {
    const best = new Map<number, Match>()
    const wordSounds = readSounds(word)

    const offer = (entry: Entry, match: Match): void => {
      for (const product of entry.products) {
        if (match.score > (best.get(product)?.score ?? 0)) best.set(product, match)
      }
    }
    const soundsLike = (entry: Entry, weight: number, min: number): number => {
      const score = wordSounds && entry.sounds ? similarity(wordSounds, entry.sounds) * weight : 0
      return score >= min ? score : 0
    }

    for (const entry of productWords.values()) {
      const text = textScore(word, entry.key)
      if (text > 0) offer(entry, { score: text, via: 'text', matched: entry.label })
      const sound = soundsLike(entry, PRODUCT_SOUND, MIN_SOUND)
      if (sound > text) offer(entry, { score: sound, via: 'sound', matched: entry.label })
    }
    for (const entry of conceptNames.values()) {
      const score = sameWord(word, entry.key)
        ? MEANING_SAME
        : soundsLike(entry, MEANING_SOUND, MIN_MEANING)
      if (score > 0) offer(entry, { score, via: 'meaning', matched: entry.label })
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

    const results: SearchResult<T>[] = []
    for (const product of candidates) {
      const match = combine(found, product)
      if (!match) continue
      const penalty = SIZE_PENALTY * (1 - sizeFit(sizes, productSizes[product] ?? []))
      results.push({ item: items[product] as T, ...match, score: match.score * (1 - penalty) })
    }
    // Sorting is stable, so equal scores keep the order of the catalogue.
    return results.sort((a, b) => b.score - a.score).slice(0, limit)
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

function addEntry(entries: Map<string, Entry>, key: string, label: string, product: number): void {
  if (!key) return
  let entry = entries.get(key)
  if (!entry) {
    entry = { key, label, sounds: readSounds(key), products: new Set() }
    entries.set(key, entry)
  }
  entry.products.add(product)
}

/** The sounds of a word, or nothing when it is too short to be compared by sound. */
function readSounds(word: string): Sound[] | undefined {
  if (/^[a-z]{1,2}$/.test(word)) return undefined
  const found = sounds(word)
  return found.length > 1 ? found : undefined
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
 * The score is the average over all query words, so matching more of them ranks higher.
 */
function combine(found: readonly Map<number, Match>[][], product: number): Match | undefined {
  type Step = { total: number; top: Match | undefined }
  const steps: Step[] = [{ total: 0, top: undefined }]

  for (let end = 1; end < found.length; end++) {
    let best = steps[end - 1] as Step // this word matches nothing
    found[end]?.forEach((matches, index) => {
      const match = matches.get(product)
      if (!match) return
      const length = index + 1
      const before = steps[end - length] as Step
      const total = before.total + match.score * length
      if (total > best.total) best = { total, top: stronger(before.top, match) }
    })
    steps.push(best)
  }

  const { total, top } = steps[steps.length - 1] as Step
  return top && { ...top, score: total / (found.length - 1) }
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
