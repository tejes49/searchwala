import {
  CONSONANT_GAPS,
  CONSONANT_WEIGHT,
  D_FOR_FLAPPED_R,
  DETAIL_COSTS,
  GLIDE_FOR_I,
  LEADING_Y_GAP,
  LENGTH_COST,
  M_FOR_NASAL_SIGN,
  OTHER_GAP,
  OTHER_SWAP,
  SAME_DETAILS,
  SWAP_COSTS,
  VOWEL_GAPS,
  VOWEL_WEIGHT,
  Y_AFTER_GLIDE_GAP,
  Z_FOR_ZH,
} from '../tuning'
import type { Heard, Sound, Vowel } from './types'

const isVowel = (sound: Sound): sound is Vowel => 'aeiou'.includes(sound)

/** The fine detail: the same sound, but said a little differently. */
function detailCost(a: Heard, b: Heard): number {
  if (!a.detail || !b.detail || a.detail === b.detail) return 0
  if (a.detail === 'flap' || b.detail === 'flap') return 0
  if (a.detail === 'dot' || b.detail === 'dot') return 0
  if (SAME_DETAILS.has(`${a.detail}/${b.detail}`)) return 0
  if (isVowel(a.sound)) return a.detail === 'glide' || b.detail === 'glide' ? 0 : LENGTH_COST
  return DETAIL_COSTS[a.sound] ?? 0
}

function swapCost(a: Heard, b: Heard): number {
  if (a.sound === b.sound) return detailCost(a, b)
  const pair = a.sound + b.sound
  if ((pair === 'ZL' || pair === 'LZ') && (a.detail === 'zh' || b.detail === 'zh')) return Z_FOR_ZH
  if ((pair === 'TR' || pair === 'RT') && (a.detail === 'flap' || b.detail === 'flap')) {
    return D_FOR_FLAPPED_R
  }
  if ((pair === 'NM' && a.detail === 'dot') || (pair === 'MN' && b.detail === 'dot')) {
    return M_FOR_NASAL_SIGN
  }
  if ((pair === 'ei' && a.detail === 'glide') || (pair === 'ie' && b.detail === 'glide')) {
    return GLIDE_FOR_I
  }
  const cost = SWAP_COSTS[pair] ?? SWAP_COSTS[b.sound + a.sound] ?? OTHER_SWAP
  return pair === 'ZS' || pair === 'SZ' ? cost + detailCost(a, b) : cost
}

/** A word made ready for comparing, so that each comparison only has to look up numbers. */
export type SoundWord = {
  /** One number for each sound with its detail. */
  codes: readonly number[]
  /** What leaving out each sound costs. */
  gaps: readonly number[]
  weight: number
  consonants: number
  firm: number
}

// Every sound with its detail gets a number the first time it is seen, and its swap costs with all
// the others are kept in a table. There are about 40, so the table stays small.
const TABLE_SIZE = 128
const known: Heard[] = []
const codeOf = new Map<string, number>()
const swaps = new Float64Array(TABLE_SIZE * TABLE_SIZE)

function encode(heard: Heard): number {
  const key = heard.sound + heard.detail
  let code = codeOf.get(key)
  if (code === undefined) {
    code = known.length
    codeOf.set(key, code)
    known.push(heard)
    known.forEach((other, i) => {
      swaps[(code as number) * TABLE_SIZE + i] = swapCost(heard, other)
      swaps[i * TABLE_SIZE + (code as number)] = swapCost(other, heard)
    })
  }
  return code
}

/** The cost of `word[i]` when the other word doesn't have it. */
function gapCost(word: readonly Heard[], i: number): number {
  const { sound } = word[i] as Heard
  if (isVowel(sound)) return VOWEL_GAPS[sound]
  if (sound === 'Y' && i === 0 && word[1]?.sound === 'e') return LEADING_Y_GAP
  return CONSONANT_GAPS[sound] ?? OTHER_GAP
}

/** Consonants that can't turn into a vowel or disappear cheaply. */
const FIRM = 'KSTPNMRLZ'
const isFirm = (sound: string): boolean => FIRM.includes(sound)
/**
 * If one word has more firm consonants than the other, each extra one must be left out or swapped
 * for a sound that isn't firm. This is the least that can cost, worked out from the cost tables.
 */
const EXTRA_FIRM_COST = Math.min(
  OTHER_SWAP,
  ...[...FIRM].map((sound) => CONSONANT_GAPS[sound] ?? OTHER_GAP),
  ...Object.entries(SWAP_COSTS)
    .filter(([pair]) => isFirm(pair[0] as string) !== isFirm(pair[1] as string))
    .map(([, cost]) => cost),
)

export function prepare(word: readonly Heard[]): SoundWord {
  const consonants = word.filter(({ sound }) => !isVowel(sound))
  return {
    codes: word.map(encode),
    gaps: word.map((_, i) => gapCost(word, i)),
    weight: word.reduce(
      (sum, { sound }) => sum + (isVowel(sound) ? VOWEL_WEIGHT : CONSONANT_WEIGHT),
      0,
    ),
    consonants: consonants.length,
    firm: consonants.filter(({ sound }) => isFirm(sound)).length,
  }
}

/** A gap costs less for a y that follows a glide in the other word: "nei" for நெய். */
function gapAfter(gap: number, code: number, before: number): number {
  return known[before]?.detail === 'glide' && known[code]?.sound === 'Y' && gap > Y_AFTER_GLIDE_GAP
    ? Y_AFTER_GLIDE_GAP
    : gap
}

/** Keeps rounding from ever skipping a word that is exactly at the limit. */
const ROUNDING = 1e-9
let previous = new Float64Array(64)
let current = new Float64Array(64)

/**
 * Compares two words: 1 is the same, 0 is nothing alike. Gives 0 when they are less alike than
 * `least`, which lets it stop early. That is what makes searching thousands of words fast.
 */
export function similarity(a: SoundWord, b: SoundWord, least = 0): number {
  const lengthA = a.codes.length
  const lengthB = b.codes.length
  if (lengthA === 0 || lengthB === 0) return 0
  const most = Math.max(a.weight, b.weight, 1)
  const limit = (1 - least) * most + ROUNDING
  if (Math.abs(a.firm - b.firm) * EXTRA_FIRM_COST > limit) return 0

  if (previous.length <= lengthB) {
    previous = new Float64Array(lengthB * 2)
    current = new Float64Array(lengthB * 2)
  }
  // Weighted edit distance, keeping only two rows of the table.
  previous[0] = 0
  for (let j = 0; j < lengthB; j++) {
    previous[j + 1] = (previous[j] as number) + (b.gaps[j] as number)
  }
  for (let i = 0; i < lengthA; i++) {
    const codeA = a.codes[i] as number
    const gapA = a.gaps[i] as number
    const row = codeA * TABLE_SIZE
    let left = (previous[0] as number) + gapA
    let lowest = left
    current[0] = left
    for (let j = 0; j < lengthB; j++) {
      const codeB = b.codes[j] as number
      left = Math.min(
        (previous[j + 1] as number) + gapAfter(gapA, codeA, codeB),
        left + gapAfter(b.gaps[j] as number, codeB, codeA),
        (previous[j] as number) + (swaps[row + codeB] as number),
      )
      current[j + 1] = left
      if (left < lowest) lowest = left
    }
    // Costs only grow, so once the whole row is over the limit the words can't match.
    if (lowest > limit) return 0
    const swap = previous
    previous = current
    current = swap
  }

  const score = Math.max(0, 1 - (previous[lengthB] as number) / most)
  return score >= least ? score : 0
}
