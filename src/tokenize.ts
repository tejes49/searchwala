/** An amount such as `12 mm`. The unit is empty for a plain number. */
export type Size = { amount: string; unit: string }
export type Tokens = { words: string[]; sizes: Size[] }

// Invisible joiners, emoji style marks and apostrophes sit inside words, so they are removed.
const IGNORED = /[\u200b-\u200d\u2060\ufeff'\u2019]|[\ufe00-\ufe0f]/g

// The nine Indian blocks all keep their digits 0-9 at positions 0x66 to 0x6f.
const INDIAN_DIGIT =
  /[\u0966-\u096f\u09e6-\u09ef\u0a66-\u0a6f\u0ae6-\u0aef\u0b66-\u0b6f\u0be6-\u0bef\u0c66-\u0c6f\u0ce6-\u0cef\u0d66-\u0d6f]/g
const DIGITS_START = 0x66
const BLOCK_SIZE = 0x80

// A number, or a run of anything that isn't a digit, space, punctuation mark, symbol or emoji.
// Written as ranges because older React Native engines can't read `\p{L}`.
const TOKEN =
  /\d+(?:\.\d+)?|[^\d\s!-@\u005b-\u0060\u007b-\u00bf\u00d7\u00f7\u0964\u0965\u0970\u0bf0-\u0bfa\u2000-\u2bff\u3000-\u303f\ud800-\udfff\uff00-\uff0f]+/g

/** Units that are always units, with one spelling to compare by. */
const UNITS = new Map(
  Object.entries({
    kg: 'kg',
    kgs: 'kg',
    kilo: 'kg',
    kilos: 'kg',
    கிலோ: 'kg',
    किलो: 'kg',
    కిలో: 'kg',
    ಕಿಲೋ: 'kg',
    കിലോ: 'kg',
    কিলো: 'kg',
    કિલો: 'kg',
    gm: 'g',
    gms: 'g',
    ml: 'ml',
    ltr: 'l',
    litre: 'l',
    litres: 'l',
    liter: 'l',
    liters: 'l',
    mm: 'mm',
    cm: 'cm',
    mtr: 'm',
    ft: 'ft',
    feet: 'ft',
    inch: 'inch',
    inches: 'inch',
    pc: 'pc',
    pcs: 'pc',
    nos: 'pc',
    unit: 'unit',
    units: 'unit',
    sqmm: 'sqmm',
    sqft: 'sqft',
    cft: 'cft',
    ton: 'ton',
    tons: 'ton',
    tonne: 'ton',
    tonnes: 'ton',
    டன்: 'ton',
    टन: 'ton',
  }),
)
/** Units only when they follow a number: "M-Sand" and "green gram" aren't sizes. */
const UNITS_AFTER_NUMBER = new Map(
  Object.entries({
    g: 'g',
    gram: 'g',
    grams: 'g',
    l: 'l',
    m: 'm',
    in: 'inch',
  }),
)

/**
 * How shops count and pack things. Beside another word they say nothing about the product, but
 * they stay words, because of names such as "roofing sheet" and கட்டு கம்பி.
 */
const PACKING = new Set(
  `load loads loadu lodu lorry bag bags moota mootai piece pieces pcs peesu box boxes bundle bundles
  packet packets pack packs coil coils sheet sheets roll rolls dozen kattu
  லோடு மூட்டை பீஸ் பாக்ஸ் பண்டல் பாக்கெட் கட்டு காயில் ஷீட்
  पीस पैकेट बंडल बोरी दर्जन`.split(/\s+/),
)

export function isPacking(word: string): boolean {
  return PACKING.has(word)
}

/** Splits text into lower-case words, keeping sizes such as `12mm` apart from them. */
export function tokenize(text: string): Tokens {
  const clean = text
    .normalize('NFC')
    .replace(IGNORED, '')
    .replace(INDIAN_DIGIT, (digit) => String((digit.charCodeAt(0) % BLOCK_SIZE) - DIGITS_START))
    .replace(/(\d),(?=\d)/g, '$1')
    .toLowerCase()

  const words: string[] = []
  const sizes: Size[] = []
  /** The size still waiting for its unit. */
  let open: Size | undefined

  for (const token of clean.match(TOKEN) ?? []) {
    if (/^\d/.test(token)) {
      open = { amount: token, unit: '' }
      sizes.push(open)
      continue
    }
    const unit = UNITS.get(token) ?? (open && UNITS_AFTER_NUMBER.get(token))
    if (unit === undefined) {
      // "5 load" is how many, not a size of the product.
      if (open && isPacking(token)) sizes.pop()
      words.push(token)
    } else if (open) open.unit = unit
    open = undefined
  }

  return { words, sizes }
}
