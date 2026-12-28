import { indicSounds, isIndic } from './indic'
import { latinSounds } from './latin'
import type { Heard, Sound } from './types'

const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff]/g

/**
 * Turns a word into its list of sounds, whichever script it is written in.
 * `வெங்காயம்` and `vengaayam` both give V e N K a Y a M.
 */
export function listen(word: string): Heard[] {
  // NFC gives a letter one form, whether it was typed as one character or built from two.
  const text = word.normalize('NFC').replace(ZERO_WIDTH, '')
  const raw: Heard[] = []

  // A word can mix scripts, so read each stretch with the right reader.
  let start = 0
  while (start < text.length) {
    const indic = isIndic(text.charCodeAt(start))
    let end = start + 1
    while (end < text.length && isIndic(text.charCodeAt(end)) === indic) end++
    const part = text.slice(start, end)
    for (const heard of indic ? indicSounds(part) : latinSounds(part)) raw.push(heard)
    start = end
  }

  return tidy(raw)
}

/** The sounds alone, without their details. */
export function sounds(word: string): Sound[] {
  return listen(word).map((heard) => heard.sound)
}

function tidy(raw: readonly Heard[]): Heard[] {
  const out: Heard[] = []
  raw.forEach((heard, i) => {
    let { sound, detail } = heard
    // m before p/b is heard as n: sambar, saanbar.
    if (sound === 'M' && raw[i + 1]?.sound === 'P') sound = 'N'
    // Doubled letters are typed both ways: thakkali, thakali.
    const last = out[out.length - 1]
    if (last?.sound === sound) {
      if (last.detail !== detail) detail = last.detail && detail ? '' : last.detail || detail
      out[out.length - 1] = { sound, detail }
    } else {
      out.push({ sound, detail })
    }
  })
  // A final "a" is rarely typed, and Hindi doesn't say it. Very short words need every sound.
  if (out.length > 2 && out[out.length - 1]?.sound === 'a') out.pop()
  return out
}
