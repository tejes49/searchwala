/** Languages the sound engine can read. */
export type LanguageCode = 'ta' | 'hi' | 'mr' | 'te' | 'kn' | 'ml' | 'bn' | 'gu' | 'pa' | 'or'

/** One thing a shop sells, with its name in each language. */
export type Concept = {
  /** Unique within the pack, such as `onion`. */
  id: string
  /** English names, linked to products as whole words. */
  en: string[]
  /** Phrases that must not link, such as `nail polish` for the concept "nail". */
  not?: string[]
} & Partial<Record<LanguageCode, string[]>>

/** A vocabulary list for one kind of shop. */
export type Pack = { name: string; concepts: Concept[] }

export type SearchOptions = {
  /** Product fields to search. Dot paths such as `details.name` and lists of strings work too. */
  keys: readonly string[]
  /** The languages your customers speak. Packs only answer in these, and in English. */
  languages: readonly LanguageCode[]
  /** Vocabulary packs, such as `grocery` from `searchwala/packs/grocery`. */
  packs?: readonly Pack[]
  /**
   * How alike two words must sound to match, up to 1. The default is 0.86. A higher number gives
   * fewer wrong results and misses more unusual spellings.
   */
  threshold?: number
}

export type SearchResult<T> = {
  item: T
  /** From 0 to 1. Higher is better. */
  score: number
  /** What matched: the word itself, a pack word, or a product word that sounds alike. */
  via: 'text' | 'meaning' | 'sound'
  /** The product word or pack word that caused the match. */
  matched: string
}

export type SearchFunction<T> = (query: string, options?: { limit?: number }) => SearchResult<T>[]
