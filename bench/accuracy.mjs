// Accuracy of the built package. Run: npm run bench, or npm run bench -- ta,hi,mr
import { readFileSync } from 'node:fs'
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'

const load = (name) =>
  JSON.parse(readFileSync(new URL(`../prototype/${name}.json`, import.meta.url), 'utf8'))
const dev = load('queries-dev')
const blind = load('queries-blind')

const languages = (process.argv[2] ?? 'ta,hi,mr,te,kn,ml,bn,gu').split(',')
const search = createSearch(load('products'), {
  keys: ['name'],
  languages,
  packs: [grocery, construction],
})

const rightFirst = (queries) =>
  `${queries.filter(({ q, id }) => search(q)[0]?.item.id === id).length}/${queries.length}`
const quiet = dev.unrelated.filter((q) => search(q).length === 0).length

console.log(`languages             ${languages.join(',')}`)
console.log(`dev, right first      ${rightFirst(dev.regional)}`)
// Scores only: the blind queries must never be used for tuning.
console.log(`blind, right first    ${rightFirst(blind)}`)
console.log(`unrelated kept quiet  ${quiet}/${dev.unrelated.length}`)
