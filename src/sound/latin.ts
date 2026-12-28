import type { Sound } from './types'

/** How Indian words are usually spelled in English letters. The longest spelling wins. */
const SPELLINGS: Record<string, Sound[]> = {
  ksh: ['K', 'S'],
  x: ['K', 'S'],

  k: ['K'],
  kh: ['K'],
  g: ['K'],
  gh: ['K'],
  c: ['K'],
  ck: ['K'],
  q: ['K'],

  s: ['S'],
  sh: ['S'],
  ch: ['S'],
  chh: ['S'],
  j: ['S'],
  jh: ['S'],
  z: ['Z'],

  t: ['T'],
  th: ['T'],
  d: ['T'],
  dh: ['T'],

  p: ['P'],
  ph: ['P'],
  b: ['P'],
  bh: ['P'],
  f: ['P'],

  n: ['N'],
  m: ['M'],
  y: ['Y'],
  r: ['R'],
  l: ['L'],
  zh: ['L'], // Tamil ழ
  v: ['V'],
  w: ['V'],
  h: ['H'],

  a: ['a'],
  aa: ['a'],
  i: ['i'],
  ii: ['i'],
  ee: ['i'],
  ie: ['i'],
  u: ['u'],
  uu: ['u'],
  oo: ['u'],
  e: ['e'],
  ai: ['e'],
  ay: ['e'],
  ae: ['e'],
  ei: ['e'],
  ey: ['e'],
  o: ['o'],
  oa: ['o'],
  au: ['o'],
  ou: ['o'],
  ow: ['o'],
}
const LONGEST = 3
const SOFT_C = /c[eiy]/y

/** Reads a word typed in English letters. Accents are dropped; other characters are skipped. */
export function latinSounds(text: string): Sound[] {
  const letters = text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
  const out: Sound[] = []
  let i = 0

  while (i < letters.length) {
    // "c" is an s in "cement" and a k in "curd".
    SOFT_C.lastIndex = i
    if (SOFT_C.test(letters)) {
      out.push('S')
      i++
      continue
    }

    let length = LONGEST
    while (length > 1 && !SPELLINGS[letters.slice(i, i + length)]) length--
    out.push(...(SPELLINGS[letters.slice(i, i + length)] ?? []))
    i += length
  }

  return out
}
