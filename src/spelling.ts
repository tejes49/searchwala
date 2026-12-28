import { ONE_TYPO_FROM, TWO_TYPOS_FROM } from './tuning'

/**
 * How many letters are wrong in a typed English word, or nothing when it is too many. Swapping
 * two neighbours ("cemnet") is one mistake. The first letter must be right: people rarely miss it.
 */
export function typos(typed: string, word: string): number | undefined {
  if (typed === word) return 0
  const shorter = Math.min(typed.length, word.length)
  const allowed = shorter >= TWO_TYPOS_FROM ? 2 : shorter >= ONE_TYPO_FROM ? 1 : 0
  if (typed[0] !== word[0] || Math.abs(typed.length - word.length) > allowed) return undefined

  const rows: number[][] = [Array.from({ length: word.length + 1 }, (_, j) => j)]
  for (let i = 1; i <= typed.length; i++) {
    const row = [i]
    for (let j = 1; j <= word.length; j++) {
      const same = typed[i - 1] === word[j - 1]
      let cost = Math.min(
        (rows[i - 1]?.[j] as number) + 1,
        (row[j - 1] as number) + 1,
        (rows[i - 1]?.[j - 1] as number) + (same ? 0 : 1),
      )
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) {
        cost = Math.min(cost, (rows[i - 2]?.[j - 2] as number) + 1)
      }
      row.push(cost)
    }
    rows.push(row)
  }
  const count = rows[typed.length]?.[word.length] as number
  return count <= allowed ? count : undefined
}

/**
 * Whether two neighbouring letters are swapped and the rest is right: "onoin" for onion. Only for
 * words in English letters. The first letter must be right here too.
 */
export function isSwapped(typed: string, word: string): boolean {
  if (typed.length !== word.length || word.length < ONE_TYPO_FROM || typed[0] !== word[0]) {
    return false
  }
  let i = 1
  while (i < word.length && typed[i] === word[i]) i++
  return (
    i + 1 < word.length &&
    typed[i] === word[i + 1] &&
    typed[i + 1] === word[i] &&
    typed.slice(i + 2) === word.slice(i + 2) &&
    /^[a-z]+$/.test(word)
  )
}
