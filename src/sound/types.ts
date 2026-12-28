/** Capital letters are consonants, small letters are vowels. `Z` is the English letter z. */
export type Consonant = 'K' | 'S' | 'T' | 'P' | 'N' | 'M' | 'Y' | 'R' | 'L' | 'V' | 'H' | 'Z'
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u'
export type Sound = Consonant | Vowel

/**
 * What the letter said beyond its sound: K can be k or g. Empty when the letter doesn't tell,
 * like Tamil க, which is read both ways.
 */
export type Detail =
  | ''
  | 'k'
  | 'g'
  | 't'
  | 'd'
  | 'p'
  | 'b'
  | 'f'
  | 's'
  | 'c' // ch
  | 'j'
  | 'z'
  | 'n'
  | 'ny' // ஞ
  | 'l'
  | 'dot' // the nasal sign ం
  | 'zh' // ழ
  | 'flap' // ड़
  | 'long'
  | 'short'
  | 'glide' // an e typed as ei, ey, ai or ay

export type Heard = { sound: Sound; detail: Detail }
