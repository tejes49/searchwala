// The plain way to compare two words, without any shortcut. The tests check that the fast version
// in src/sound/distance.ts always gives exactly the same score.

import type { Heard, Sound, Vowel } from '../../src/sound/types'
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
} from '../../src/tuning'

const isVowel = (sound: Sound): sound is Vowel => 'aeiou'.includes(sound)

export function countConsonants(word: readonly Heard[]): number {
  return word.filter(({ sound }) => !isVowel(sound)).length
}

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

/** The cost of `word[i]` when the other word, read up to `before`, doesn't have it. */
function gapCost(word: readonly Heard[], i: number, before: Heard | undefined): number {
  const { sound } = word[i] as Heard
  if (isVowel(sound)) return VOWEL_GAPS[sound]
  if (sound === 'Y') {
    if (i === 0 && word[1]?.sound === 'e') return LEADING_Y_GAP
    if (before?.detail === 'glide') return Y_AFTER_GLIDE_GAP
  }
  return CONSONANT_GAPS[sound] ?? OTHER_GAP
}

/** How much a word has to say. */
function weight(word: readonly Heard[]): number {
  return word.reduce(
    (sum, { sound }) => sum + (isVowel(sound) ? VOWEL_WEIGHT : CONSONANT_WEIGHT),
    0,
  )
}

/** Compares two lists of sounds: 1 is the same, 0 is nothing alike. */
export function similarity(a: readonly Heard[], b: readonly Heard[]): number {
  if (a.length === 0 || b.length === 0) return 0

  // Weighted edit distance, keeping only two rows of the table.
  let previous = [0]
  for (let j = 0; j < b.length; j++) {
    previous.push((previous[j] as number) + gapCost(b, j, undefined))
  }
  for (let i = 0; i < a.length; i++) {
    const soundA = a[i] as Heard
    const current = [(previous[0] as number) + gapCost(a, i, undefined)]
    for (let j = 0; j < b.length; j++) {
      const soundB = b[j] as Heard
      current.push(
        Math.min(
          (previous[j + 1] as number) + gapCost(a, i, soundB),
          (current[j] as number) + gapCost(b, j, soundA),
          (previous[j] as number) + swapCost(soundA, soundB),
        ),
      )
    }
    previous = current
  }

  const distance = previous[b.length] as number
  return Math.max(0, 1 - distance / Math.max(weight(a), weight(b), 1))
}
