import type { Consonant, Sound } from './types'

// Unicode gives each of the nine scripts a block of 0x80 characters, in nearly the same letter
// order. So the position inside the block says which letter it is, whatever the script.
const FIRST = 0x0900
const LAST = 0x0d7f
const BLOCK_SIZE = 0x80

const BENGALI = 1
const GURMUKHI = 2
const ODIA = 4
const TAMIL = 5
const TELUGU = 6
const KANNADA = 7
const MALAYALAM = 8

// Positions that the rules below need by name.
const ANUSVARA_SIGNS = [0x01, 0x02]
const DDA = 0x21
const DDHA = 0x22
const NA = 0x28
const YA = 0x2f
const HARD_RA = 0x31
const NUKTA = 0x3c
const VIRAMA = 0x4d

/** The consonants from ka (0x15) to ha (0x39), one character per position. */
const CONSONANTS = 'KKKKNSSSSNTTTTNTTTTNNPPPPMYRRLLLVSSSH'
const KA = 0x15

const VOWEL_LETTERS: Record<number, Sound[]> = {
  5: ['a'],
  6: ['a'],
  7: ['i'],
  8: ['i'],
  9: ['u'],
  10: ['u'],
  11: ['R', 'i'],
  13: ['e'],
  14: ['e'],
  15: ['e'],
  16: ['e'],
  17: ['o'],
  18: ['o'],
  19: ['o'],
  20: ['o'],
}

const VOWEL_SIGNS: Record<number, Sound[]> = {
  62: ['a'],
  63: ['i'],
  64: ['i'],
  65: ['u'],
  66: ['u'],
  67: ['R', 'i'],
  69: ['e'],
  70: ['e'],
  71: ['e'],
  72: ['e'],
  73: ['o'],
  74: ['o'],
  75: ['o'],
  76: ['o'],
  87: ['o'],
}

/** Consonants that only some scripts have. Here the shared letter order doesn't hold. */
const EXTRA_CONSONANTS: Record<number, Record<number, Consonant>> = {
  [BENGALI]: { 112: 'R', 113: 'V' }, // Assamese ৰ ৱ
  [GURMUKHI]: { 92: 'R' }, // ੜ
  [ODIA]: { 95: 'Y', 113: 'V' }, // ୟ ୱ
  [TELUGU]: { 88: 'S', 89: 'S', 90: 'R' }, // ౘ ౙ ౚ
  [KANNADA]: { 94: 'L' }, // ೞ
}

/** Letters that are a bare consonant, with no "a" after them. */
const VOWELLESS: Record<number, Record<number, Consonant>> = {
  [BENGALI]: { 78: 'T' }, // ৎ
  [GURMUKHI]: { 112: 'N' }, // tippi ੰ, a nasal sign
  // Chillu letters: ൔ ൕ ൖ ൺ ൻ ർ ൽ ൾ ൿ
  [MALAYALAM]: {
    84: 'M',
    85: 'Y',
    86: 'L',
    122: 'N',
    123: 'N',
    124: 'R',
    125: 'L',
    126: 'L',
    127: 'K',
  },
}
const CHILLU_N = 0x7b

export function isIndic(codePoint: number): boolean {
  return codePoint >= FIRST && codePoint <= LAST
}

/** Reads letters of the nine Indian scripts. Expects NFC text without zero-width joiners. */
export function indicSounds(text: string): Sound[] {
  const out: Sound[] = []
  let i = 0

  while (i < text.length) {
    const code = text.charCodeAt(i)
    const script = Math.floor((code - FIRST) / BLOCK_SIZE)
    const start = FIRST + script * BLOCK_SIZE
    const letter = code - start
    /** Position of the letter `distance` places away, or a number that matches nothing. */
    const near = (distance: number): number => text.charCodeAt(i + distance) - start

    if (ANUSVARA_SIGNS.includes(letter)) {
      out.push('N')
      i++
      continue
    }

    const vowel = VOWEL_LETTERS[letter]
    if (vowel) {
      out.push(...vowel)
      i++
      continue
    }

    const vowelless = VOWELLESS[script]?.[letter]
    if (vowelless) {
      out.push(vowelless)
      i++
      continue
    }

    let consonant =
      EXTRA_CONSONANTS[script]?.[letter] ?? (CONSONANTS[letter - KA] as Consonant | undefined)
    if (!consonant) {
      i++ // digits, punctuation, stray signs, and the silent Gurmukhi addak ੱ
      continue
    }

    // Tamil ற்ற is said "tr", as in காற்று (kaatru): the first ற is a T, the second stays R.
    if (script === TAMIL && letter === HARD_RA && near(1) === VIRAMA && near(2) === HARD_RA) {
      consonant = 'T'
    }

    // Malayalam റ്റ is said "tt", and ന്റ is said "nt", as in സിമന്റ് (cement).
    if (script === MALAYALAM && letter === HARD_RA) {
      const doubled = near(1) === VIRAMA && near(2) === HARD_RA
      const afterDoubled = near(-1) === VIRAMA && near(-2) === HARD_RA
      const afterN = (near(-1) === VIRAMA && near(-2) === NA) || near(-1) === CHILLU_N
      if (doubled || afterDoubled || afterN) consonant = 'T'
    }

    let next = i + 1
    const hasNukta = near(1) === NUKTA
    if (hasNukta) {
      next++
      // ड़ and ढ़ are said "r". Other dotted letters keep the sound of the plain letter.
      if (letter === DDA || letter === DDHA) consonant = 'R'
    }

    // Bengali য and Odia ଯ are said "j". With a dot (য়), or joined to the letter before, it is "y".
    if (
      (script === BENGALI || script === ODIA) &&
      letter === YA &&
      !hasNukta &&
      near(-1) !== VIRAMA
    ) {
      consonant = 'S'
    }

    out.push(consonant)

    // A consonant carries "a" unless a vowel sign replaces it or a virama removes it.
    const sign = text.charCodeAt(next) - start
    const signVowel = VOWEL_SIGNS[sign]
    if (sign === VIRAMA) {
      next++
    } else if (signVowel) {
      out.push(...signVowel)
      next++
    } else {
      out.push('a')
    }
    i = next
  }

  return out
}
