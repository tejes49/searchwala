import Fuse from 'fuse.js'
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'
import { products } from './products.js'

const EXAMPLES = ['vengaayam', 'pyaaz', 'manal', 'sengal', 'kambi', 'வெங்காயம்']
const LANGUAGES = {
  ta: ['Tamil', 'தமிழ்'],
  hi: ['Hindi', 'हिन्दी'],
  mr: ['Marathi', 'मराठी'],
  te: ['Telugu', 'తెలుగు'],
  kn: ['Kannada', 'ಕನ್ನಡ'],
  ml: ['Malayalam', 'മലയാളം'],
  bn: ['Bengali', 'বাংলা'],
  gu: ['Gujarati', 'ગુજરાતી'],
}
const LIMIT = 5
const packs = [grocery, construction]
const concepts = packs.flatMap((pack) => pack.concepts)

const $ = (id) => document.getElementById(id)
const input = $('query')
const chosen = new Set(['ta', 'hi'])
const fuse = new Fuse(products, { keys: ['name'] })
let search

function make(tag, text, attributes = {}) {
  const element = document.createElement(tag)
  if (text) element.textContent = text
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
  return element
}

/** Says why a result matched, in plain words. */
function reason({ via, matched }, query) {
  const label = make('p', '', { class: `why ${via}` })
  if (via === 'text') {
    const whole = query.toLowerCase().split(/\s+/).includes(matched)
    label.append(whole ? 'Same word: ' : 'Close to the word: ', make('b', matched))
  } else if (via === 'sound') {
    label.append('Sounds like: ', make('b', matched))
  } else {
    const has = (concept, code) => concept[code]?.includes(matched)
    const code = [...chosen].find((one) => concepts.some((concept) => has(concept, one)))
    const concept = concepts.find((one) => (code ? has(one, code) : one.en.includes(matched)))
    const language = code ? LANGUAGES[code][0] : 'another name'
    label.append(
      make('b', matched, code ? { lang: code } : {}),
      ` is ${language} for ${concept?.en[0]}`,
    )
  }
  return label
}

function show(list, results, toItem) {
  list.replaceChildren(
    ...(results.length > 0
      ? results.map(toItem)
      : [make('li', 'Nothing found', { class: 'empty' })]),
  )
}

function update() {
  const query = input.value.trim()
  const ours = query ? search(query, { limit: LIMIT }) : []
  const theirs = query ? fuse.search(query, { limit: LIMIT }) : []

  show($('our-results'), ours, (result) => {
    const item = make('li')
    item.append(make('p', result.item.name, { class: 'product' }), reason(result, query))
    return item
  })
  show($('their-results'), theirs, ({ item: { name } }) => {
    const item = make('li')
    item.append(make('p', name, { class: 'product' }))
    return item
  })
  if (!query) {
    for (const list of [$('our-results'), $('their-results')]) {
      list.replaceChildren(make('li', 'Type something', { class: 'empty' }))
    }
  }
  $('status').textContent = query
    ? `First results for “${query}”`
    : 'Type a word, or tap an example above.'
  for (const button of $('examples').children) {
    button.setAttribute('aria-pressed', String(button.textContent === query))
  }
}

function rebuild() {
  // Built once for each choice of languages, then used for every key press.
  search = createSearch(products, { keys: ['name'], languages: [...chosen], packs })
  update()
}

for (const example of EXAMPLES) {
  const button = make('button', example, { type: 'button' })
  button.addEventListener('click', () => {
    input.value = example
    update()
  })
  $('examples').append(button)
}

for (const [code, [name, own]] of Object.entries(LANGUAGES)) {
  const label = make('label')
  const box = make('input', '', { type: 'checkbox', value: code })
  box.checked = chosen.has(code)
  box.addEventListener('change', () => {
    if (box.checked) chosen.add(code)
    else chosen.delete(code)
    rebuild()
  })
  label.append(box, make('span', name), make('span', own, { lang: code, class: 'own' }))
  $('languages').append(label)
}

$('count').textContent = products.length
$('catalogue').append(...products.map(({ name }) => make('li', name)))
input.addEventListener('input', update)
$('form').addEventListener('submit', (event) => {
  event.preventDefault()
  input.blur() // closes the keyboard on a phone, so the results are visible
})

input.value = EXAMPLES[0]
rebuild()
