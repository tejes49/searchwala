import { MIN_SIMILARITY } from './tuning'
import type { LanguageCode, SearchOptions } from './types'

const LANGUAGES: readonly LanguageCode[] = [
  'ta',
  'hi',
  'mr',
  'te',
  'kn',
  'ml',
  'bn',
  'gu',
  'pa',
  'or',
]

/** Throws an error that says how to fix the options. Only developers see these, never customers. */
export function checkOptions(products: unknown, options: SearchOptions): void {
  if (!Array.isArray(products)) {
    throw new TypeError('searchwala: the first argument must be an array of products.')
  }
  const { keys, languages, packs = [], threshold } = options ?? {}
  if (!Array.isArray(keys) || keys.length === 0 || keys.some((key) => !key)) {
    throw new TypeError(
      "searchwala: `keys` must list at least one product field to search, such as keys: ['name'].",
    )
  }
  if (!Array.isArray(languages)) {
    throw new TypeError(
      "searchwala: `languages` must list what your customers speak, such as languages: ['ta', 'hi'].",
    )
  }
  for (const language of languages) {
    if (!LANGUAGES.includes(language)) {
      throw new TypeError(
        `searchwala: unknown language "${language}". Use one of: ${LANGUAGES.join(', ')}.`,
      )
    }
  }
  if (!Array.isArray(packs) || packs.some((pack) => !Array.isArray(pack?.concepts))) {
    throw new TypeError(
      "searchwala: `packs` must be an array of packs, such as packs: [grocery] with import { grocery } from 'searchwala/packs/grocery'.",
    )
  }
  if (threshold !== undefined && !(threshold > 0 && threshold <= 1)) {
    throw new RangeError(
      `searchwala: \`threshold\` must be above 0 and at most 1, but it was ${threshold}. Leave it out for the default, ${MIN_SIMILARITY}.`,
    )
  }
}

export function checkLimit(limit: number): void {
  if (!(limit >= 1)) {
    throw new RangeError(`searchwala: \`limit\` must be 1 or more, but it was ${limit}.`)
  }
}
