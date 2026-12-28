// Compares the built package with Fuse.js and MiniSearch. Run: npm run bench:compare
//
// Fuse.js and MiniSearch are good libraries. They match spelling and were never made to know that
// "vengayam" means onion. So each is measured twice: as people normally set it up, and with every
// searchwala pack word added to the products as an extra field, which is the best it can do here.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import Fuse from 'fuse.js'
import MiniSearch from 'minisearch'
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'

const load = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const products = load('../prototype/products.json')
const blind = load('../prototype/queries-blind.json')
const added = load('./queries.json')
const packs = [grocery, construction]
export const ALL = ['ta', 'hi', 'mr', 'te', 'kn', 'ml', 'bn', 'gu']

/** The products with their names in every chosen language, found through searchwala itself. */
function withPackWords(languages) {
  const words = new Map(products.map(({ id }) => [id, []]))
  for (const concept of packs.flatMap((pack) => pack.concepts)) {
    const find = createSearch(products, {
      keys: ['name'],
      languages: [],
      packs: [
        { name: 'one', concepts: [{ id: concept.id, en: [concept.en[0]], not: concept.not }] },
      ],
    })
    for (const { item, via } of find(concept.en[0], { limit: 100 })) {
      if (via !== 'text') continue
      words.get(item.id).push(...languages.flatMap((language) => concept[language] ?? []))
    }
  }
  return products.map((product) => ({ ...product, words: words.get(product.id).join(' ') }))
}

const fuse = (items, keys) => {
  const index = new Fuse(items, { keys })
  return (query) => index.search(query).map(({ item }) => item)
}
const miniSearch = (items, fields) => {
  // The fuzzy and prefix settings from MiniSearch's own examples.
  const index = new MiniSearch({ fields, searchOptions: { fuzzy: 0.2, prefix: true } })
  index.addAll(items)
  return (query) => index.search(query).map(({ id }) => products[id])
}

export function searchers(languages) {
  const more = withPackWords(languages)
  const ours = createSearch(products, { keys: ['name'], languages, packs })
  return {
    searchwala: (query) => ours(query).map(({ item }) => item),
    'Fuse.js': fuse(products, ['name']),
    MiniSearch: miniSearch(products, ['name']),
    'Fuse.js + pack words': fuse(more, ['name', 'words']),
    'MiniSearch + pack words': miniSearch(more, ['name', 'words']),
  }
}

export function scores(search) {
  const right = (queries) =>
    `${queries.filter(({ q, id }) => search(q)[0]?.id === id).length}/${queries.length}`
  const held = added.unrelatedHeldOut
  return {
    blind: right(blind),
    english: right(added.english),
    heldOut: `${held.filter((q) => search(q).length === 0).length}/${held.length}`,
  }
}

export const EXAMPLES = [
  'vengaayam',
  'வெங்காயம்',
  'pyaaz',
  'kanda',
  'manal',
  'sengal',
  'kambi',
  'onion',
]

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const languages of [ALL, ['ta', 'hi']]) {
    console.log(`\nlanguages ${languages.join(',')}`)
    console.log('                          blind    English  unrelated held out')
    for (const [name, search] of Object.entries(searchers(languages))) {
      const { blind, english, heldOut } = scores(search)
      console.log(`${name.padEnd(25)} ${blind.padEnd(8)} ${english.padEnd(8)} ${heldOut}`)
    }
  }
  const all = searchers(['ta', 'hi', 'mr'])
  console.log('\nfirst result, languages ta,hi,mr')
  for (const query of EXAMPLES) {
    const row = ['searchwala', 'Fuse.js', 'MiniSearch'].map(
      (name) => all[name](query)[0]?.name ?? '-',
    )
    console.log(query.padEnd(12), row.join(' | '))
  }
}
