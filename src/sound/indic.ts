import type { Consonant, Detail, Heard, Sound } from './types'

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
const NYA = 0x1e
const NUKTA = 0x3c
const GURMUKHI_RRA = 0x5c
const VIRAMA = 0x4d

/** The consonants from ka (0x15) to ha (0x39), one character per position. */
const CONSONANTS = 'KKKKNSSSSNTTTTNTTTTNNPPPPMYRRLLLVSSSH'
const KA = 0x15

/** What each of those letters says beyond its sound. A dot means nothing more. */
const DETAILS = 'kkggnccjjNttddnttddnnp.bb....llz.sss.'
const DETAIL_NAMES: Record<string, Detail> = { N: 'ny', z: 'zh', '.': '' }
/** Tamil and Malayalam write k and g (t and d, p and b) with one letter, unless it is doubled. */
const STOPS = 'KTPS'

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

/** Positions of the long vowels, as letters and as signs. */
const LONG_VOWELS = [0x06, 0x08, 0x0a, 0x3e, 0x40, 0x42]
/** Positions of the vowels whose short and long forms are different letters. */
const SHORT_VOWELS = [0x05, 0x07, 0x09, 0x3f, 0x41]

function vowelDetail(position: number): Detail {
  if (LONG_VOWELS.includes(position)) return 'long'
  return SHORT_VOWELS.includes(position) ? 'short' : ''
}

export function isIndic(codePoint: number): boolean {
  return codePoint >= FIRST && codePoint <= LAST
}

/** Reads letters of the nine Indian scripts. Expects NFC text without zero-width joiners. */
export function indicSounds(text: string): Heard[] {
  const out: Heard[] = []
  const add = (sound: Sound, detail: Detail = ''): void => {
    out.push({ sound, detail })
  }
  let i = 0

  while (i < text.length) {
    const code = text.charCodeAt(i)
    const script = Math.floor((code - FIRST) / BLOCK_SIZE)
    const start = FIRST + script * BLOCK_SIZE
    const letter = code - start
    /** Position of the letter `distance` places away, or a number that matches nothing. */
    const near = (distance: number): number => text.charCodeAt(i + distance) - start

    if (ANUSVARA_SIGNS.includes(letter)) {
      add('N', 'dot')
      i++
      continue
    }

    const vowel = VOWEL_LETTERS[letter]
    if (vowel) {
      for (const sound of vowel) add(sound, vowelDetail(letter))
      i++
      continue
    }

    const vowelless = VOWELLESS[script]?.[letter]
    if (vowelless) {
      add(vowelless)
      i++
      continue
    }

    let consonant =
      EXTRA_CONSONANTS[script]?.[letter] ?? (CONSONANTS[letter - KA] as Consonant | undefined)
    if (!consonant) {
      i++ // digits, punctuation, stray signs, and the silent Gurmukhi addak ੱ
      continue
    }

    const mark = DETAILS[letter - KA] ?? ''
    let detail = DETAIL_NAMES[mark] ?? (mark as Detail)
    const doubled =
      (near(1) === VIRAMA && near(2) === letter) || (near(-1) === VIRAMA && near(-2) === letter)
    if ((script === TAMIL || script === MALAYALAM) && !doubled && letter < NA) {
      if (STOPS.includes(consonant) && detail !== 'j') detail = ''
    }
    if ((script === TAMIL || script === MALAYALAM) && !doubled && detail === 'p') detail = ''
    // ஞ before ச is the plain n of "manjal". Only on its own is it a different sound.
    if (letter === NYA && near(1) === VIRAMA && CONSONANTS[near(2) - KA] === 'S') detail = ''

    // Tamil ற்ற is said "tr", as in காற்று (kaatru): the first ற is a T, the second stays R.
    if (script === TAMIL && letter === HARD_RA && near(1) === VIRAMA && near(2) === HARD_RA) {
      consonant = 'T'
    }

    // Malayalam റ്റ is said "tt", and ന്റ is said "nt", as in സിമന്റ് (cement).
    if (script === MALAYALAM && letter === HARD_RA) {
      const afterN = (near(-1) === VIRAMA && near(-2) === NA) || near(-1) === CHILLU_N
      if (doubled || afterN) consonant = 'T'
    }

    let next = i + 1
    const hasNukta = near(1) === NUKTA
    if (hasNukta) {
      next++
      // ड़ and ढ़ are said "r". Other dotted letters keep the sound of the plain letter.
      if (letter === DDA || letter === DDHA) {
        consonant = 'R'
        detail = 'flap'
      }
    }

    // Bengali য and Odia ଯ are said "j". With a dot (য়), or joined to the letter before, it is "y".
    if (
      (script === BENGALI || script === ODIA) &&
      letter === YA &&
      !hasNukta &&
      near(-1) !== VIRAMA
    ) {
      consonant = 'S'
      detail = 'j'
    }

    if (script === GURMUKHI && letter === GURMUKHI_RRA) detail = 'flap'
    add(consonant, detail)

    // A consonant carries "a" unless a vowel sign replaces it or a virama removes it.
    const sign = text.charCodeAt(next) - start
    const signVowel = VOWEL_SIGNS[sign]
    if (sign === VIRAMA) {
      next++
    } else if (signVowel) {
      for (const sound of signVowel) add(sound, vowelDetail(sign))
      next++
    } else {
      add('a', 'short')
    }
    i = next
  }

  return out
}
