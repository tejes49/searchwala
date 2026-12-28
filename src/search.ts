import { createLinker, sameWord, wordForms } from './link'
import { checkLimit, checkOptions } from './options'
import { listen, prepare, type SoundWord, similarity } from './sound'
import { isSwapped, typos } from './spelling'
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
type Name = { key: string; label: string }
/** One searchable word and the products it leads to, by position. */
type Entry = {
  key: string
  label: string
  /** Missing when the word is too short, or is English and must be spelled right. */
  sounds: SoundWord | undefined
  /** The products, in catalogue order. */
  products: number[]
  /** For each of those products, how many words follow this one in its name. */
  wordsAfter: number[]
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

  const concepts = (options.packs ?? []).flatMap((pack) => pack.concepts)
  const findConcepts = createLinker(concepts)
  const toName = (label: string): Name => ({ key: tokenize(label).words.join(''), label })
  const conceptNames = concepts.map((concept) => ({
    english: concept.en.map(toName),
    native: options.languages.flatMap((language) => concept[language] ?? []).map(toName),
  }))

  items.forEach((item, product) => {
    const fields = options.keys.flatMap((key) => readField(item, key.split('.'))).map(tokenize)
    const texts = fields.map((field) => field.words)
    productSizes.push(fields.flatMap((field) => field.sizes))
    for (const words of texts) {
      words.forEach((word, i) => {
        addEntry(productWords, { key: word, label: word }, product, words.length - 1 - i, true)
      })
    }
    for (const concept of findConcepts(texts)) {
      const names = conceptNames[concept]
      for (const name of names?.english ?? []) {
        // The text and sound layers already cover the words in the product itself.
        if (texts.some((words) => words.includes(name.label))) continue
        addEntry(englishNames, name, product, 0, false)
      }
      for (const name of names?.native ?? []) addEntry(nativeNames, name, product, 0, true)
    }
  })

  /** Product words by their singular, to find "onions" and "onion" from each other. */
  const byForm = new Map<string, Entry[]>()
  for (const entry of productWords.values()) {
    for (const form of wordForms(entry.key)) {
      const list = byForm.get(form)
      if (list) list.push(entry)
      else byForm.set(form, [entry])
    }
  }

  /** The best match of one query word for every product it finds. */
  function matchWord(word: string): Map<number, Match> {
    const best = new Map<number, Match>()
    // "2 load" must not find something that sounds like "load".
    const wordSounds = isPacking(word) ? undefined : readSounds(word)
    const plurals = new Set(wordForms(word).flatMap((form) => byForm.get(form) ?? []))

    const offer = (entry: Entry, via: Match['via'], score: number): void => {
      for (let i = 0; i < entry.products.length; i++) {
        const product = entry.products[i] as number
        const wordsAfter = entry.wordsAfter[i] as number
        const current = best.get(product)
        if (
          !current ||
          score > current.score ||
          (score === current.score && wordsAfter < current.wordsAfter)
        ) {
          best.set(product, { score, via, matched: entry.label, wordsAfter })
        }
      }
    }
    const soundsLike = (entry: Entry): number => {
      if (!wordSounds || !entry.sounds) return 0
      return similarity(
        wordSounds,
        entry.sounds,
        minSimilarity(wordSounds, entry.sounds, threshold),
      )
    }

    for (const entry of productWords.values()) {
      const text = plurals.has(entry)
        ? word === entry.key
          ? TEXT_SAME
          : TEXT_PLURAL
        : startScore(word, entry.key)
      if (text > 0) offer(entry, 'text', text)
      // Nothing that only sounds alike can beat the start of the same word.
      let sound = text > PRODUCT_SOUND ? 0 : soundsLike(entry) * PRODUCT_SOUND
      // Two swapped letters are a slip of the finger, not another sound. Pack words in Indian
      // languages never get this: they are only compared by sound.
      if (isSwapped(word, entry.key)) sound = Math.max(sound, PRODUCT_SOUND - TYPO_PENALTY)
      if (sound > text) offer(entry, 'sound', sound)
    }
    for (const entry of nativeNames.values()) {
      const score = word === entry.key ? MEANING_SAME : soundsLike(entry) * MEANING_SOUND
      if (score > 0) offer(entry, 'meaning', score)
    }
    for (const entry of englishNames.values()) {
      const score = englishScore(word, entry.key)
      if (score > 0) offer(entry, 'meaning', score)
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
    const combine = createCombiner(found, weights)
    const ranked: { match: Match; score: number; product: number }[] = []
    let highest = 0
    for (const product of candidates) {
      const { total, match } = combine(product)
      if (!match) continue
      const penalty = SIZE_PENALTY * (1 - sizeFit(sizes, productSizes[product] ?? []))
      const score = total * (1 - penalty)
      if (score < highest * HIDE_BELOW) continue
      if (score > highest) highest = score
      ranked.push({ match, score, product })
    }

    const lowest = highest * HIDE_BELOW
    return (
      ranked
        .filter(({ score }) => score >= lowest)
        // In English the last word names the thing: "copper wire" is a wire, "wire nail" is a nail.
        // Full ties keep the order of the catalogue.
        .sort(
          (a, b) =>
            b.score - a.score || a.match.wordsAfter - b.match.wordsAfter || a.product - b.product,
        )
        .slice(0, limit)
        .map(({ match, score, product }) => ({
          item: items[product] as T,
          score,
          via: match.via,
          matched: match.matched,
        }))
    )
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
  { key, label }: Name,
  product: number,
  wordsAfter: number,
  bySound: boolean,
): void {
  if (!key) return
  let entry = entries.get(key)
  if (!entry) {
    entry = {
      key,
      label,
      sounds: bySound ? readSounds(key) : undefined,
      products: [],
      wordsAfter: [],
    }
    entries.set(key, entry)
  }
  // Products come one after the other, so a repeated word is always at the end of the list.
  const last = entry.products.length - 1
  if (entry.products[last] === product) {
    entry.wordsAfter[last] = Math.min(wordsAfter, entry.wordsAfter[last] as number)
  } else {
    entry.products.push(product)
    entry.wordsAfter.push(wordsAfter)
  }
}

/**
 * The sounds of a word, or nothing when it must match as text. That is for very short words, and
 * for English letters without a vowel: TMT and PVC are read letter by letter, so their "sounds"
 * mean nothing. Missing vowels cost little, so TMT would be close to టమాటా (tomato).
 */
function readSounds(word: string): SoundWord | undefined {
  if (/^([a-z]{1,2}|[b-df-hj-np-tv-z]+)$/.test(word)) return undefined
  const found = listen(word)
  return found.length > 1 ? prepare(found) : undefined
}

function minSimilarity(a: SoundWord, b: SoundWord, threshold: number): number {
  const consonants = Math.min(a.consonants, b.consonants)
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

/** The score of a word that is still being typed: "oni" is closer to "onion" than "on" is. */
function startScore(query: string, word: string): number {
  if (query.length < 2 || !word.startsWith(query)) return 0
  return TEXT_START + (TEXT_PLURAL - TEXT_START) * (query.length / word.length)
}

/**
 * Finds the best way to split the query into single and joined words, for one product at a time.
 * The score is the weighted average over the query words, so matching more of them ranks higher.
 */
function createCombiner(
  found: readonly Map<number, Match>[][],
  weights: readonly number[],
): (product: number) => { total: number; match: Match | undefined } {
  const sum = (list: readonly number[]): number => list.reduce((total, one) => total + one, 0)
  const all = sum(weights)
  const joined = found.map((row, end) => row.map((_, i) => sum(weights.slice(end - i - 1, end))))
  // The best total for the first words of the query, and its strongest match.
  const totals = [0]
  const matches: (Match | undefined)[] = [undefined]

  return (product) => {
    for (let end = 1; end < found.length; end++) {
      const row = found[end] as Map<number, Match>[]
      let total = totals[end - 1] as number // this word matches nothing
      let top = matches[end - 1]
      for (let i = 0; i < row.length; i++) {
        const match = row[i]?.get(product)
        if (!match) continue
        const before = end - i - 1
        const sumHere = (totals[before] as number) + match.score * (joined[end]?.[i] as number)
        if (sumHere > total) {
          total = sumHere
          top = stronger(matches[before], match)
        }
      }
      totals[end] = total
      matches[end] = top
    }
    const last = found.length - 1
    return { total: (totals[last] as number) / all, match: matches[last] }
  }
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
