// Speed of the built package. Run: npm run bench:speed
// With --check it only measures 5,000 products and fails above the target.
import { readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'
import { makeQueries, measure } from './measure.mjs'
import { countUniqueWords, makeShop } from './shop.mjs'

const TARGET_MS = 10
const load = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const queries = makeQueries(load('../prototype/queries-dev.json'), load('./queries.json'))
const packs = [grocery, construction]
const concepts = packs.flatMap((pack) => pack.concepts)
const checkOnly = process.argv.includes('--check')
const rounds = Number(process.env.ROUNDS ?? 5)

console.log(`Node ${process.version}, ${cpus()[0]?.model.trim()}, ${queries.length} queries`)
console.log('products  unique words  languages  median ms  slowest 5% ms  index ms')
let failed = false
for (const size of checkOnly ? [5000] : [100, 1000, 5000]) {
  const products = makeShop(size, concepts)
  for (const languages of [
    ['ta', 'hi', 'mr', 'te', 'kn', 'ml', 'bn', 'gu'],
    ['ta', 'hi'],
  ]) {
    const options = { keys: ['name'], languages, packs }
    const { median, slow, build } = measure(createSearch, products, options, queries, rounds)
    if (median >= TARGET_MS) failed = true
    console.log(
      [
        String(size).padEnd(9),
        String(countUniqueWords(products)).padEnd(13),
        (languages.length === 8 ? 'all 8' : languages.join(',')).padEnd(10),
        median.toFixed(2).padEnd(10),
        slow.toFixed(2).padEnd(14),
        build.toFixed(0),
      ].join(' '),
    )
  }
}
if (checkOnly && failed) {
  console.error(`Too slow: the target is a median under ${TARGET_MS} ms with 5,000 products.`)
  process.exit(1)
}
