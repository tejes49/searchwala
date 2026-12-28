import type { Detail, Heard, Sound } from './types'

/**
 * How Indian words are usually spelled in English letters: the sounds, then the detail of the
 * first one. The longest spelling wins.
 */
const SPELLINGS: Record<string, [string, Detail?]> = {
  ksh: ['KS'],
  x: ['KS'],

  k: ['K', 'k'],
  kh: ['K', 'k'],
  c: ['K', 'k'],
  ck: ['K', 'k'],
  q: ['K', 'k'],
  g: ['K', 'g'],
  gh: ['K', 'g'],

  s: ['S', 's'],
  sh: ['S', 's'],
  ch: ['S', 'c'],
  chh: ['S', 'c'],
  j: ['S', 'j'],
  jh: ['S', 'j'],
  z: ['Z', 'z'],

  t: ['T', 't'],
  th: ['T'], // the South writes both த sounds "th"
  d: ['T', 'd'],
  dh: ['T', 'd'],

  p: ['P', 'p'],
  ph: ['P'], // फ is written both "ph" and "f"
  b: ['P', 'b'],
  bh: ['P', 'b'],
  f: ['P', 'f'],

  n: ['N', 'n'],
  m: ['M'],
  y: ['Y'],
  r: ['R'],
  l: ['L'],
  zh: ['L', 'zh'], // Tamil ழ
  v: ['V'],
  w: ['V'],
  h: ['H'],

  // One letter can be a short or a long vowel. Two letters are always long.
  a: ['a'],
  aa: ['a', 'long'],
  i: ['i'],
  ii: ['i', 'long'],
  ee: ['i', 'long'],
  ie: ['i'],
  u: ['u'],
  uu: ['u', 'long'],
  oo: ['u', 'long'],
  e: ['e'],
  ae: ['e'],
  ai: ['e', 'glide'],
  ay: ['e', 'glide'],
  ei: ['e', 'glide'],
  ey: ['e', 'glide'],
  o: ['o'],
  oa: ['o'],
  au: ['o'],
  ou: ['o'],
  ow: ['o'],
}
const LONGEST = 3
const SOFT_C = /c[eiy]/y
/** A y between two vowels starts the next syllable: ven-ga-yam, the-yi-la. */
const Y_BETWEEN_VOWELS = /[ae]y[aeiou]/y
/** The n of "manjal" is the plain n of மஞ்சள், whichever n that script writes. */
const N_BEFORE_J = /n(j|ch)/y

/** Reads a word typed in English letters. Accents are dropped; other characters are skipped. */
export function latinSounds(text: string): Heard[] {
  const letters = text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
  const out: Heard[] = []
  let i = 0
  const at = (pattern: RegExp): boolean => {
    pattern.lastIndex = i
    return pattern.test(letters)
  }

  while (i < letters.length) {
    // "c" is an s in "cement" and a k in "curd".
    if (at(SOFT_C)) {
      out.push({ sound: 'S', detail: 's' })
      i++
      continue
    }
    if (at(N_BEFORE_J)) {
      out.push({ sound: 'N', detail: '' })
      i++
      continue
    }

    let length = at(Y_BETWEEN_VOWELS) ? 1 : LONGEST
    while (length > 1 && !SPELLINGS[letters.slice(i, i + length)]) length--
    const [found, detail = ''] = SPELLINGS[letters.slice(i, i + length)] ?? ['']
    for (const sound of found) out.push({ sound: sound as Sound, detail })
    i += length
  }

  return out
}
