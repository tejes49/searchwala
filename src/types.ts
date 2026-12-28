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
