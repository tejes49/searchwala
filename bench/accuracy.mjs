// Accuracy of the built package, measured with the real search.
// Run: npm run bench, or npm run bench -- ta,hi
import { readFileSync } from 'node:fs'
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'

const load = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const dev = load('../prototype/queries-dev.json')
const blind = load('../prototype/queries-blind.json')
const added = load('./queries.json')

const languages = (process.argv[2] ?? 'ta,hi,mr,te,kn,ml,bn,gu').split(',')
const search = createSearch(load('../prototype/products.json'), {
  keys: ['name'],
  languages,
  packs: [grocery, construction],
})

const isRight = ({ q, id }) => search(q)[0]?.item.id === id
const rightFirst = (queries) => `${queries.filter(isRight).length}/${queries.length}`
const isQuiet = (q) => search(q).length === 0
const quiet = (words) => `${words.filter(isQuiet).length}/${words.length}`
const print = (label, value) => console.log(label.padEnd(30), value)

const devByLanguage = Object.entries(added.devLanguages).map(([language, words]) => [
  language,
  dev.regional.filter(({ q }) => words.includes(q)),
])
const blindByLanguage = [...new Set(blind.map(({ lang }) => lang))].map((language) => [
  language,
  blind.filter(({ lang }) => lang === language),
])
const byLanguage = (groups) =>
  groups.map(([language, queries]) => `${language} ${rightFirst(queries)}`).join('  ')
const allUnrelated = [...dev.unrelated, ...added.unrelatedTune, ...added.unrelatedHeldOut]

print('languages', languages.join(','))
print('dev, right first', rightFirst(dev.regional))
print('  by language', byLanguage(devByLanguage))
// Scores only: the blind queries must never be used for tuning.
print('blind, right first', rightFirst(blind))
print('  by language', byLanguage(blindByLanguage))
print('English, right first', rightFirst(added.english))
print('unrelated, no results', quiet(allUnrelated))
print('  original 40', quiet(dev.unrelated))
print('  new, used for tuning', quiet(added.unrelatedTune))
print('  new, held out', quiet(added.unrelatedHeldOut))

const wrong = (queries) =>
  queries
    .filter((query) => !isRight(query))
    .map(({ q }) => `${q} -> ${search(q)[0]?.item.name ?? 'nothing'}`)
const noisy = (words) =>
  words
    .filter((q) => !isQuiet(q))
    .map((q) => `${q} -> ${search(q)[0].item.name} (${search(q)[0].matched})`)
console.log('\nStill wrong (blind and held out not shown):')
for (const line of [
  ...wrong(dev.regional),
  ...wrong(added.english),
  ...noisy([...dev.unrelated, ...added.unrelatedTune]),
]) {
  console.log(`  ${line}`)
}
