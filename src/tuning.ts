import type { Detail, Vowel } from './sound/types'

// Every cost and threshold in one place. Tuned on prototype/queries-dev.json and the
// `unrelatedTune` half of bench/queries.json, never on the blind queries or the held-out half.
// After any change run `npm run bench`.

/* ---------- Comparing sounds: 0 is no difference, 1 is a whole missing consonant ---------- */

/** Swapping two sounds that people mix up. The order of the pair doesn't matter. */
export const SWAP_COSTS: Record<string, number> = {
  PV: 0.4, // Bengali and Hindi speakers mix b and v
  NM: 0.35, // m before a consonant is often written n
  LR: 0.6,
  ZS: 0, // pyaz and pyaj; the details below still tell z from "ch"
  TR: 0.5,
  KH: 0.4, // Kannada h is k in its neighbours
  SH: 0.6,
  ST: 0.7,
  KS: 0.7,
  // Vowels next to each other in the mouth are close.
  ei: 0.12,
  ou: 0.12,
  ae: 0.22,
  ao: 0.22,
  ai: 0.35,
  au: 0.35,
  iu: 0.4,
  eo: 0.4,
  eu: 0.4,
  io: 0.4,
  // y and v slide into the vowels next to them.
  Yi: 0.1,
  Ye: 0.15,
  Vu: 0.15,
  Vo: 0.2,
}
/** Any other swap costs more than leaving a consonant out, because it is a different word. */
export const OTHER_SWAP = 1.2
/** Tamil ழ is written both "zh" and "z", so only that l is close to z. */
export const Z_FOR_ZH = 0.1
/** ड़ is said between r and d, and people type both: gur, gud. */
export const D_FOR_FLAPPED_R = 0.1

/** The nasal dot at the end of a word is said m: అల్లం is allam. */
export const M_FOR_NASAL_SIGN = 0.05
/** The "ai" of chair is close to e, but not to the long ee of ചീര. */
export const GLIDE_FOR_I = 0.35

/** Leaving out a sound. Weak sounds are often not typed at all. */
export const VOWEL_GAPS: Record<Vowel, number> = { a: 0.1, e: 0.25, i: 0.25, o: 0.25, u: 0.25 }
export const CONSONANT_GAPS: Partial<Record<string, number>> = {
  H: 0.35, // breathy sounds: dahi, dai
  Y: 0.35,
  N: 0.6, // nasal signs are often skipped
}
export const OTHER_GAP = 1
/** "yennai" for எண்ணெய்: many people type a y before a word that starts with e. */
export const LEADING_Y_GAP = 0.05
/** "nei" for நெய்: the i is the final y, so the y isn't really missing. */
export const Y_AFTER_GLIDE_GAP = 0.05

/**
 * The fine detail: both words have the same sound, but one is t and the other d. Small, because
 * Tamil doesn't write the difference and people type either one. It only breaks near ties.
 */
export const DETAIL_COSTS: Record<string, number> = {
  K: 0.1, // k, g
  T: 0.1, // t, d
  P: 0.1, // p, b, f
  S: 0.2, // s, ch, j: easier to hear apart than k and g
  Z: 0.2, // z against s or ch
  N: 0.1, // ன/ண against ஞ
  L: 0.05, // ழ against ல/ள
}
/** Long and short vowels. The smallest cost, because length is rarely typed with care. */
export const LENGTH_COST = 0.03
/** Details that count as the same. */
export const SAME_DETAILS: ReadonlySet<string> = new Set<`${Detail}/${Detail}`>(['z/j', 'j/z'])

/** How much a sound says about its word. Consonants carry more than vowels. */
export const CONSONANT_WEIGHT = 1
export const VOWEL_WEIGHT = 0.35

/* ---------- Deciding what counts as a match ---------- */

/** How alike two words must sound. Shops can raise it with the `threshold` option. */
export const MIN_SIMILARITY = 0.86
/**
 * Added to that when the shorter word has only one consonant, or only two. Short words say little,
 * so chance matches are common and they must fit better.
 */
export const EXTRA_FOR_ONE_CONSONANT = 0.06
export const EXTRA_FOR_TWO_CONSONANTS = 0.03

/**
 * Spelling mistakes allowed in the English names of a pack: none below 4 letters, 1, then 2.
 * Two swapped letters in a product's own word also need at least 4 letters.
 */
export const ONE_TYPO_FROM = 4
export const TWO_TYPOS_FROM = 9

/* ---------- Ranking: the layers, strongest first ---------- */

/** The word is in the product. Nothing may beat it. */
export const TEXT_SAME = 1
/** Its plural or singular is in the product. Above any pack match. */
export const TEXT_PLURAL = 0.995
/** The start of a word, rising towards TEXT_PLURAL as more of it is typed. */
export const TEXT_START = 0.9
/** Exactly a word of the pack. */
export const MEANING_SAME = 0.99
/** Multiplies the similarity to a pack word. */
export const MEANING_SOUND = 0.98
/** Multiplies the similarity to a word of the product. Below the packs, which are checked words. */
export const PRODUCT_SOUND = 0.95
/** Taken off for each spelling mistake in an English word. */
export const TYPO_PENALTY = 0.04

/** Weight of packing words (load, box) beside 1 for others: enough to break ties, no more. */
export const PACKING_WEIGHT = 0.03
/** Taken off when none of the sizes in the query fit the product. */
export const SIZE_PENALTY = 0.05
/** Results below this share of the best score are hidden: they match only part of the query. */
export const HIDE_BELOW = 0.7
