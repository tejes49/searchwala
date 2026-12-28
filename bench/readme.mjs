// Writes the measured tables in README.md, between the <!-- name --> marks. Run: npm run readme
// With --check it changes nothing and fails when a table is out of date.
import { readFileSync, writeFileSync } from 'node:fs'
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'
import { ALL, EXAMPLES, scores, searchers } from './compare.mjs'
import { findsWrong, largeShop } from './large-shop.mjs'

const url = (path) => new URL(path, import.meta.url)
const load = (path) => JSON.parse(readFileSync(url(path), 'utf8'))
const table = (head, rows) =>
  [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n')

const dev = load('../prototype/queries-dev.json')
const added = load('./queries.json')
const products = load('../prototype/products.json')
const unrelated = [...dev.unrelated, ...added.unrelatedTune, ...added.unrelatedHeldOut]
const TWO = ['ta', 'hi']

function examples() {
  const search = searchers(['ta', 'hi', 'mr'])
  const first = (name, query) => search[name](query)[0]?.name ?? 'nothing'
  return table(
    ['Customer types', 'Fuse.js finds', 'searchwala finds'],
    EXAMPLES.map((query) => [`\`${query}\``, first('Fuse.js', query), first('searchwala', query)]),
  )
}

function accuracy() {
  const all = scores(searchers(ALL).searchwala)
  const two = scores(searchers(TWO).searchwala)
  const wrong = (languages) => `${findsWrong(unrelated, languages).length}/${unrelated.length}`
  return table(
    ['Test', 'All 8 pack languages', 'Tamil and Hindi only'],
    [
      ['Blind queries: right product first', all.blind, two.blind],
      ['Held-out unrelated words: correctly find nothing', all.heldOut, two.heldOut],
      [
        `Larger shop (${largeShop.length} products): unrelated words that **wrongly** find something`,
        wrong(ALL),
        wrong(TWO),
      ],
    ],
  )
}

function compare() {
  const search = searchers(ALL)
  return table(
    ['Library', 'Blind queries', 'English queries', 'Unrelated words that find nothing'],
    ['searchwala', 'Fuse.js', 'MiniSearch'].map((name) => {
      const { blind, english, heldOut } = scores(search[name])
      return [name, blind, english, heldOut]
    }),
  )
}

function threshold() {
  const right = (languages, value) => {
    const search = createSearch(products, {
      keys: ['name'],
      languages,
      packs: [grocery, construction],
      threshold: value,
    })
    const found = dev.regional.filter(({ q, id }) => search(q)[0]?.item.id === id)
    return `${found.length}/${dev.regional.length}`
  }
  return table(
    ['`threshold`', 'Wrong matches in the larger shop', 'Tuning queries still found'],
    [0.86, 0.9, 0.93, 0.96].map((value) => [
      value === 0.86 ? '0.86 (default)' : value.toFixed(2),
      `${findsWrong(unrelated, ALL, value).length}/${unrelated.length}`,
      right(ALL, value),
    ]),
  )
}

function languages() {
  const counts = new Map()
  let name = ''
  for (const line of readFileSync(url('../packs/REVIEW.md'), 'utf8').split('\n')) {
    if (line.startsWith('## ')) name = line.split(': ')[1]
    const status = line.split('|')[3]?.trim()
    if (!status?.includes('checked')) continue
    const count = counts.get(name) ?? { words: 0, checked: 0 }
    count.words++
    if (status === 'checked') count.checked++
    counts.set(name, count)
  }
  const codes = {
    Tamil: 'ta',
    Hindi: 'hi',
    Marathi: 'mr',
    Telugu: 'te',
    Kannada: 'kn',
    Malayalam: 'ml',
    Bengali: 'bn',
    Gujarati: 'gu',
    Punjabi: 'pa',
    Odia: 'or',
  }
  return table(
    ['Language', 'Code', 'Pack words', 'Checked by a native speaker'],
    Object.entries(codes).map(([language, code]) => {
      const { words, checked } = counts.get(language) ?? { words: 0, checked: 0 }
      const status = words === 0 ? '-' : checked === 0 ? 'none yet' : `${checked} of ${words}`
      return [language, `\`${code}\``, words || 'none yet', status]
    }),
  )
}

const file = url('../README.md')
const before = readFileSync(file, 'utf8')
let after = before
for (const [name, make] of Object.entries({ examples, accuracy, compare, threshold, languages })) {
  const block = new RegExp(`(<!-- ${name} -->\n)[\\s\\S]*?(<!-- /${name} -->)`)
  if (!block.test(after)) throw new Error(`README.md has no <!-- ${name} --> block`)
  after = after.replace(block, (_, open, close) => `${open}\n${make()}\n\n${close}`)
}
if (after === before) console.log('README tables are up to date')
else if (process.argv.includes('--check')) {
  console.error('README tables are out of date. Run: npm run readme')
  process.exit(1)
} else {
  writeFileSync(file, after)
  console.log('README tables updated')
}
