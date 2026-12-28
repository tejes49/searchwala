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

/** A name of a concept. `blocks` is for the `not` list. */
type Phrase = { concept: number; words: string[]; blocks: boolean }

/**
 * Prepares the concepts and returns a function that says which ones a product is about, by their
 * position. It is given the words of each searched field. Only whole words count, so a "Sandal"
 * is never linked to "sand".
 */
export function createLinker(
  concepts: readonly Concept[],
): (texts: readonly string[][]) => number[] {
  // Phrases by every form of their first word, so a product only looks at those that can fit.
  const phrases = new Map<string, Phrase[]>()
  const add = (concept: number, names: readonly string[], blocks: boolean): void => {
    for (const name of names) {
      const { words } = tokenize(name)
      for (const form of wordForms(words[0] ?? '')) {
        if (!form) continue
        const list = phrases.get(form)
        if (list) list.push({ concept, words, blocks })
        else phrases.set(form, [{ concept, words, blocks }])
      }
    }
  }
  concepts.forEach(({ id: _id, en, not = [], ...native }, concept) => {
    // Names in every language of the pack, so products named in an Indian script link too.
    add(concept, [...en, ...Object.values(native).flat()], false)
    add(concept, not, true)
  })

  return (texts) => {
    const linked = new Set<number>()
    const blocked = new Set<number>()
    for (const text of texts) {
      text.forEach((word, start) => {
        for (const form of wordForms(word)) {
          for (const { concept, words, blocks } of phrases.get(form) ?? []) {
            const fits = words.every((expected, i) => {
              const found = text[start + i]
              return i === 0 || (found !== undefined && sameWord(found, expected))
            })
            if (fits) (blocks ? blocked : linked).add(concept)
          }
        }
      })
    }
    return [...linked].filter((concept) => !blocked.has(concept)).sort((a, b) => a - b)
  }
}
