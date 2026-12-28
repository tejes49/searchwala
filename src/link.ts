import { tokenize } from './tokenize'
import type { Concept } from './types'

/** The word and what it could be the simple plural of: `chillies` gives `chilli` and `chilly`. */
export function wordForms(word: string): string[] {
  const forms = [word]
  if (!/^[a-z]{4,}$/.test(word) || !word.endsWith('s') || word.endsWith('ss')) return forms
  forms.push(word.slice(0, -1))
  if (word.endsWith('es')) forms.push(word.slice(0, -2))
  if (word.endsWith('ies')) forms.push(`${word.slice(0, -3)}y`)
  if (word.endsWith('ves')) forms.push(`${word.slice(0, -3)}f`)
  return forms
}

export function sameWord(a: string, b: string): boolean {
  if (a === b) return true
  const formsOfB = wordForms(b)
  return wordForms(a).some((form) => formsOfB.includes(form))
}

/** Whether the words of a phrase appear side by side, as whole words. */
function hasPhrase(text: readonly string[], phrase: readonly string[]): boolean {
  if (phrase.length === 0) return false
  return text.some((_, start) =>
    phrase.every((word, i) => {
      const found = text[start + i]
      return found !== undefined && sameWord(found, word)
    }),
  )
}

/** A concept with its names already split into words. */
export type PreparedConcept = {
  /** English names. They are both linked to products and searchable. */
  english: string[][]
  /** Names in every language of the pack, used to link products named in an Indian script. */
  native: string[][]
  not: string[][]
}

const split = (names: readonly string[] = []): string[][] =>
  names.map((name) => tokenize(name).words)

export function prepareConcept(concept: Concept): PreparedConcept {
  const { id: _id, en, not, ...names } = concept
  return { english: split(en), native: split(Object.values(names).flat()), not: split(not) }
}

/**
 * Whether a product is about a concept. `texts` holds the words of each searched field.
 * Whole words only, so a "Sandal" is never linked to "sand".
 */
export function isLinked(texts: readonly string[][], concept: PreparedConcept): boolean {
  const has = (phrase: string[]): boolean => texts.some((text) => hasPhrase(text, phrase))
  return (concept.english.some(has) || concept.native.some(has)) && !concept.not.some(has)
}
