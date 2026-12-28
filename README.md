# searchwala

Product search that finds "Fresh Onion" when customers type `vengaayam`, `வெங்காயம்`, `pyaaz` or `kanda`.

**[Try the demo](https://tejes49.github.io/searchwala/)**

This is an early version, so the API may change before 1.0.

<!-- examples -->

| Customer types | Fuse.js finds | searchwala finds |
| --- | --- | --- |
| `vengaayam` | nothing | Fresh Onion 1 kg |
| `வெங்காயம்` | nothing | Fresh Onion 1 kg |
| `pyaaz` | Potato 1 kg | Fresh Onion 1 kg |
| `kanda` | M-Sand (1 unit) | Fresh Onion 1 kg |
| `manal` | Garlic 250 g | M-Sand (1 unit) |
| `sengal` | Brinjal 500 g | Red Clay Brick (1000 nos) |
| `kambi` | Garlic 250 g | TMT Steel Rod 12 mm |
| `onion` | Fresh Onion 1 kg | Fresh Onion 1 kg |

<!-- /examples -->

This is the first result in a small test shop of 29 products, with Tamil, Hindi and Marathi turned on. Fuse.js is a good library with a different job: it matches spelling, and it was never made to know that `vengaayam` means onion.

## Install

```sh
npm install searchwala
```

```js
import { createSearch } from 'searchwala'
import { grocery } from 'searchwala/packs/grocery'

const products = [{ name: 'Fresh Onion 1 kg' }, { name: 'Country Tomato 500 g' }]
const search = createSearch(products, { keys: ['name'], languages: ['ta', 'hi'], packs: [grocery] })
search('vengaayam')
// [{ item: { name: 'Fresh Onion 1 kg' }, score: 0.98, via: 'meaning', matched: 'வெங்காயம்' }]
```

It has no dependencies. The core is about 6.1 KB (minified and gzipped), the grocery pack is under 10 KB and the construction pack is under 5 KB. TypeScript types are included.

### Without a build tool

Load it from jsDelivr in any web page:

```html
<script type="module">
  import { createSearch } from 'https://cdn.jsdelivr.net/npm/searchwala@0.1.0/dist/index.js'
  import { grocery } from 'https://cdn.jsdelivr.net/npm/searchwala@0.1.0/dist/packs/grocery.js'

  const products = [{ name: 'Fresh Onion 1 kg' }, { name: 'Country Tomato 500 g' }]
  const search = createSearch(products, { keys: ['name'], languages: ['ta', 'hi'], packs: [grocery] })
  console.log(search('vengaayam')[0].item.name) // Fresh Onion 1 kg
</script>
```

## How it works

A query can match a product in three ways, strongest first:

| `via` | Example | Why it matches |
|---|---|---|
| `text` | `onion` → Onion | The same word, its plural, or the start of the word |
| `meaning` | `pyaaz` → Onion | It sounds like प्याज, which the grocery pack links to "onion" |
| `sound` | `koppar` → Copper Wire | It sounds like a word in the product name, or is that word with two neighbouring letters swapped (`onoin`) |

People spell Indian words in English letters in many ways. searchwala turns each word into a list of sounds, so `vengayam`, `vengaayam` and `வெங்காயம்` come out the same. That is why a pack usually needs only one spelling of each word.

## Getting good results

- **Turn on only the languages your customers speak, and only the packs you sell from.** Every extra language is one more chance that an unrelated word sounds like something. It also makes search faster.
- **Build the search once and reuse it.** `createSearch` prepares an index, which is the slow part. Call it when your products load, not on every key press. Call it again when the products change.

```jsx
// React: build once for each list of products
const search = useMemo(() => createSearch(products, options), [products])
```

- **It works with any backend.** Search runs in the browser, on a list of products you have already loaded. The server can be Spring Boot, Django, Laravel, Node or a plain JSON file. It only has to send the products:

```js
const response = await fetch('/api/products') // for example, a Spring Boot endpoint
const search = createSearch(await response.json(), { keys: ['name'], languages: ['ta'], packs: [grocery] })
```

Send only fields that are fine for everyone to see, and check prices again on the server when an order is placed.

It runs in modern browsers and in Node. It uses no Node-only or browser-only features, so it should work in React Native too, but we haven't tested that yet.

## Options

```ts
createSearch(products, {
  keys: ['name', 'tags', 'details.brand'],
  languages: ['ta', 'hi', 'mr'],
  packs: [grocery, construction],
  threshold: 0.86,
})
```

| Option | Needed | What it does |
|---|---|---|
| `keys` | yes | Product fields to search. Dot paths and lists of strings work. |
| `languages` | yes | Languages the packs should answer in. See the codes [below](#languages). |
| `packs` | no | Vocabulary packs. Without one, search uses only text and sound. |
| `threshold` | no | How alike two words must sound, up to 1. The default is 0.86. |

`createSearch` returns a function: `search(query, { limit: 10 })`. Each result has:

- `item`: your product, with its own type
- `score`: from 0 to 1, higher is better
- `via`: `text`, `meaning` or `sound`
- `matched`: the word that caused the match, which helps when a result looks wrong

Sizes such as `1 kg` or `12mm` only change the order of results. Packing words such as `box` or `load` hardly count. Results that score far below the best one are left out.

### Fewer wrong results

A higher `threshold` gives fewer wrong matches and misses more unusual spellings. With all 8 pack languages on:

<!-- threshold -->

| `threshold` | Wrong matches in the larger shop | Tuning queries still found |
| --- | --- | --- |
| 0.86 (default) | 19/108 | 108/108 |
| 0.90 | 9/108 | 107/108 |
| 0.93 | 5/108 | 103/108 |
| 0.96 | 2/108 | 91/108 |

<!-- /threshold -->

The tuning queries are the ones we used while building the library, so read that column as a comparison between rows, not as accuracy. With only Tamil and Hindi on, 0.90 already loses common spellings such as `reti` (sand).

## Packs

| Pack | Import | Concepts |
|---|---|---|
| Grocery | `searchwala/packs/grocery` | 121 |
| Construction | `searchwala/packs/construction` | 70 |

### Make your own pack

```ts
import type { Pack } from 'searchwala'

const stationery: Pack = {
  name: 'stationery',
  concepts: [
    {
      id: 'notebook',
      en: ['notebook', 'note book'], // English names, linked to your products as whole words
      not: ['notebook cooler'], // product names that mean something else
      ta: ['நோட்டு'], // each language in its own script
      hi: ['कॉपी'],
    },
  ],
}
```

One spelling for each language is usually enough. Add a second one only when people say the word differently, such as சர்க்கரை and சக்கரை for sugar.

## Languages

<!-- languages -->

| Language | Code | Pack words | Checked by a native speaker |
| --- | --- | --- | --- |
| Tamil | `ta` | 239 | 238 of 239 |
| Hindi | `hi` | 207 | none yet |
| Marathi | `mr` | 135 | none yet |
| Telugu | `te` | 148 | none yet |
| Kannada | `kn` | 148 | none yet |
| Malayalam | `ml` | 146 | none yet |
| Bengali | `bn` | 133 | none yet |
| Gujarati | `gu` | 127 | none yet |
| Punjabi | `pa` | none yet | - |
| Odia | `or` | none yet | - |

<!-- /languages -->

**Only the Tamil words have been checked by a native speaker**, all but one. The other words may contain mistakes. The sound engine can read Punjabi and Odia, but no pack has words for them yet.

If you speak one of these languages, please help. Checking a list takes no programming: [CONTRIBUTING.md](CONTRIBUTING.md) shows how. Every word and its status is in [packs/REVIEW.md](packs/REVIEW.md).

## Accuracy

<!-- accuracy -->

| Test | All 8 pack languages | Tamil and Hindi only |
| --- | --- | --- |
| Blind queries: right product first | 101/119 | 59/119 |
| Held-out unrelated words: correctly find nothing | 32/34 | 32/34 |
| Larger shop (191 products): unrelated words that **wrongly** find something | 19/108 | 12/108 |

<!-- /accuracy -->

How to read this:

- **Blind queries** are 119 regional food names from India's food tables (IFCT 2017), written in English letters. They come from six languages, so many can't be found with only Tamil and Hindi on. We never used them for tuning. Their mistakes were seen once while making the first prototype, so we don't call them "never seen".
- **Held-out unrelated words** are 34 words such as `towel` and `bedsheet` that were set aside before tuning. The shop doesn't sell them, so the right answer is nothing.
- **The larger shop matters most if you have many products.** The first two tests use a shop of 29 products. With more products and more languages there is more to match by accident, and about one unrelated word in six finds something wrong with all 8 languages on.

These tests cover food and a few building materials. Your shop will give different numbers, so try your own customers' searches.

### Compared with other libraries

All 8 pack languages on, searching product names in the 29-product shop:

<!-- compare -->

| Library | Blind queries | English queries | Unrelated words that find nothing |
| --- | --- | --- | --- |
| searchwala | 101/119 | 38/38 | 32/34 |
| Fuse.js | 3/119 | 32/38 | 9/34 |
| MiniSearch | 1/119 | 33/38 | 34/34 |

<!-- /compare -->

[Fuse.js](https://www.fusejs.io) and [MiniSearch](https://github.com/lucaong/minisearch) are good libraries that were never designed for this. MiniSearch is better than searchwala at finding nothing for unrelated words. We wrote the 38 English queries ourselves, and some use other names from our packs, such as `eggplant` for Brinjal, so that column favours searchwala. Fuse.js uses its default settings. MiniSearch uses prefix search and `fuzzy: 0.2`. We also gave both libraries our pack words as an extra field. The scores stayed the same, because the packs hold words in Indian scripts and these queries are in English letters.

If your customers search only in English, use one of them. They have more features.

### Speed

We measured with 5,000 generated products and all 8 languages, on a laptop with an Intel Core i7-1360P. The same code ran about four times faster on some days than on others, so here are our fastest and slowest runs:

| Where | Search (median) | Slowest 5% of searches | Building the index |
|---|---|---|---|
| Node | 0.6 to 2.2 ms | from 1.8 to 7.1 ms | 0.03 to 0.23 seconds |
| Browser, CPU slowed down 4 times to be closer to a phone | 2.2 to 11.1 ms | from 8.0 to 35.9 ms | 0.13 to 0.70 seconds |

### Run the tests yourself

```sh
npm run bench          # accuracy
npm run bench:compare  # Fuse.js and MiniSearch
npm run bench:speed    # speed
npm run bench:slow     # speed in Edge or Chrome with a slower CPU
```

The accuracy, comparison, threshold and language tables, and the first table on this page, are written by `npm run readme`.

## Known limits

- **Some words really do sound the same.** With all languages on, `charger` finds jaggery, because it sounds like ശർക്കര, and `bandage` finds okra, because it sounds like బెండకాయ.
- **A few everyday words match by accident.** With Tamil or Hindi on, `shampoo` finds fennel, because it sounds like சோம்பு and सौंफ. With Hindi on, `saree` finds steel rod, because it sounds like सरिया. If your customers type such words, skip your own list before you search:

  ```js
  const skip = new Set(['saree', 'shampoo'])
  const results = skip.has(query.trim().toLowerCase()) ? [] : search(query)
  ```

- **Short words are risky.** They have few sounds to compare, so `comb` finds கம்பி (steel rod).
- **Packs know only what is in them.** If a concept is missing, only text and sound can match.
- **English words borrowed into Tamil still match by sound.** பெயிண்ட் finds "Nail Paint" as well as wall paint.
- **It holds all products in memory.** It is made for shops with thousands of products, not millions.

## Credits

The food names in the blind test come from the MIT-licensed [`@ifct2017/descriptions`](https://github.com/ifct2017/descriptions) package, based on the Indian Food Composition Tables 2017.

## Licence

[MIT](LICENSE)
