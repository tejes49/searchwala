import type { Sound } from './types'

const VOWELS = 'aeiou'
const isVowel = (sound: Sound): boolean => VOWELS.includes(sound)

/** Cost of swapping two sounds that people mix up. The order of the pair doesn't matter. */
const SWAP_COSTS: Record<string, number> = {
  // consonants
  PV: 0.4,
  NM: 0.35,
  LR: 0.6,
  ZS: 0,
  ZL: 0.2, // Tamil ழ is written both "zh" and "z"
  TR: 0.5,
  KH: 0.4,
  SH: 0.6,
  ST: 0.7,
  KS: 0.7,
  // vowels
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
  // y and v slide into the vowels next to them
  Yi: 0.1,
  Ye: 0.15,
  Vu: 0.15,
  Vo: 0.2,
}
const OTHER_SWAP = 1.2

function swapCost(a: Sound, b: Sound): number {
  if (a === b) return 0
  return SWAP_COSTS[a + b] ?? SWAP_COSTS[b + a] ?? OTHER_SWAP
}

/** Cost of a sound that is in one word and missing from the other. */
function gapCost(sound: Sound): number {
  if (sound === 'a') return 0.1
  if (isVowel(sound)) return 0.25
  if (sound === 'H' || sound === 'Y') return 0.35
  if (sound === 'N') return 0.6
  return 1
}

/** Tamil speakers often type a "y" before a word that starts with "e": yennai for எண்ணெய். */
const LEADING_Y = 0.05

/** The cost of each sound of a word when the other word doesn't have it. */
function gapCosts(word: readonly Sound[]): number[] {
  const costs = word.map(gapCost)
  if (word[0] === 'Y' && word[1] === 'e') costs[0] = LEADING_Y
  return costs
}

/** How much a word has to say. Consonants carry more than vowels. */
function weight(word: readonly Sound[]): number {
  return word.reduce((sum, sound) => sum + (isVowel(sound) ? 0.35 : 1), 0)
}

/** Compares two lists of sounds: 1 is the same, 0 is nothing alike. */
export function similarity(a: readonly Sound[], b: readonly Sound[]): number {
  if (a.length === 0 || b.length === 0) return 0

  // Weighted edit distance, keeping only two rows of the table.
  const gapsA = gapCosts(a)
  const gapsB = gapCosts(b)
  let previous = [0]
  for (const [j, gap] of gapsB.entries()) previous.push((previous[j] as number) + gap)

  for (const [i, soundA] of a.entries()) {
    const gapA = gapsA[i] as number
    const current = [(previous[0] as number) + gapA]
    for (const [j, soundB] of b.entries()) {
      current.push(
        Math.min(
          (previous[j + 1] as number) + gapA,
          (current[j] as number) + (gapsB[j] as number),
          (previous[j] as number) + swapCost(soundA, soundB),
        ),
      )
    }
    previous = current
  }

  const distance = previous[b.length] as number
  return Math.max(0, 1 - distance / Math.max(weight(a), weight(b), 1))
}
