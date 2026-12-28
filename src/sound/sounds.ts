import { indicSounds, isIndic } from './indic'
import { latinSounds } from './latin'
import type { Sound } from './types'

const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff]/g

/**
 * Turns a word into its list of sounds, whichever script it is written in.
 * `வெங்காயம்` and `vengaayam` both give V e N K a Y a M.
 */
export function sounds(word: string): Sound[] {
  // NFC gives a letter one form, whether it was typed as one character or built from two.
  const text = word.normalize('NFC').replace(ZERO_WIDTH, '')
  const raw: Sound[] = []

  // A word can mix scripts, so read each stretch with the right reader.
  let start = 0
  while (start < text.length) {
    const indic = isIndic(text.charCodeAt(start))
    let end = start + 1
    while (end < text.length && isIndic(text.charCodeAt(end)) === indic) end++
    const part = text.slice(start, end)
    for (const sound of indic ? indicSounds(part) : latinSounds(part)) raw.push(sound)
    start = end
  }

  return tidy(raw)
}

function tidy(raw: Sound[]): Sound[] {
  const out: Sound[] = []
  for (let i = 0; i < raw.length; i++) {
    let sound = raw[i] as Sound
    // m before p/b is heard as n: sambar, saanbar.
    if (sound === 'M' && raw[i + 1] === 'P') sound = 'N'
    // Doubled letters are typed both ways: thakkali, thakali.
    if (out[out.length - 1] !== sound) out.push(sound)
  }
  // A final "a" is rarely typed, and Hindi doesn't say it. Very short words need every sound.
  if (out.length > 2 && out[out.length - 1] === 'a') out.pop()
  return out
}
