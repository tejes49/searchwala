# CLAUDE.md: searchwala

Search that understands how India types.

A shop's catalogue says "Fresh Onion 1 kg". Customers type `vengayam`, `vengaayam`, `வெங்காயம்`, `pyaaz` or `kanda`. Normal search libraries return nothing. `searchwala` returns the onion.

- **npm package:** `searchwala`
- **GitHub repo:** `tejes49/searchwala`
- **Licence:** MIT
- **Users:** JavaScript/TypeScript developers building shopping, grocery and delivery apps for India
- **First real user:** BuildKart (construction materials, Trichy)

---

## 1. Rules for Claude Code

1. Work on **one phase at a time**. At the end of a phase, run its checks, commit, push, give a short summary, then **stop and wait** for me to say "next phase".
2. You run the git commit and push commands yourself. Use clear messages such as `feat: add sound engine`.
3. **Never add a `Co-Authored-By` line, a "Generated with Claude" line, or any other AI credit** to commits, tags, PRs or release notes.
4. **Never run `npm publish`, and never ask for, read or store an npm token or OTP.** I log in and publish myself.
5. **No runtime dependencies.** Dev dependencies are fine. Ask me before adding one that this file doesn't mention.
6. Never lower a test's target to make it pass. If a target can't be reached, stop and show me the numbers.
7. Every accuracy number in the README must come from a benchmark script in this repo.
8. If something here turns out to be wrong or outdated, tell me. Don't silently work around it.
9. Explain things to me in simple words.

---

## 2. How it works

A query can match a product in three ways, strongest first:

| Layer       | Example           | How                                                                                      |
| ----------- | ----------------- | ---------------------------------------------------------------------------------------- |
| **Text**    | `onion` → Onion   | Same word, or the start of the word                                                      |
| **Meaning** | `pyaaz` → Onion   | The query sounds like a word in a vocabulary pack, and that pack entry points to "onion" |
| **Sound**   | `simint` → Cement | The query sounds like a word in the product itself                                       |

**Sound engine.** Turns a word into a list of sounds:

```
வெங்காயம்   → V e N K a Y a M
vengaayam  → V e N K a Y a M     same
vengayam   → V e N K e a M       very close
```

Nine Indian scripts (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam) follow nearly the same letter order in Unicode. So one offset table reads all nine, with a few exceptions per script. Two sound lists are compared with a weighted edit distance: changing a vowel costs little, changing a consonant costs a lot.

**Vocabulary pack.** A list of concepts with their name in each language. Usually **one spelling per language is enough**, because the sound engine absorbs the other spellings.

---

## 3. Starting point: `prototype/`

This folder holds a working proof of concept. Read all of it before writing code. It is rough code: port the ideas and clean them up.

| File                 | What it is                                                                    |
| -------------------- | ----------------------------------------------------------------------------- |
| `sound.mjs`          | The sound engine: `sounds(word)` and `similar(a, b)`                          |
| `pack.json`          | 29 concepts, keyed by language                                                |
| `products.json`      | A 29-product test catalogue                                                   |
| `queries-dev.json`   | 108 regional queries and 40 unrelated words. **Tune on these.**               |
| `queries-blind.json` | 119 food names from India's food tables (IFCT 2017). **Never tune on these.** |
| `bench.mjs`          | Prints the baseline: `node prototype/bench.mjs`                               |

Baseline with all 8 pack languages on:

| Test                                          | Result  |
| --------------------------------------------- | ------- |
| Dev queries, right product first              | 101/108 |
| Blind queries, right product first            | 99/119  |
| Unrelated words that correctly return nothing | 37/40   |

With fewer languages on, scores on these files drop, because they contain queries in languages that are switched off. That is expected. Always say which languages a number was measured with.

### Known bugs to fix

1. **`reti` (sand) ranks Red Clay Brick first.** "red" and "reti" sound alike once t/d and vowel endings are loosened.
2. **`manal` (sand) ranks Turmeric first with all languages on.** Malayalam മഞ്ഞൾ (turmeric) collapses to the same sounds. With only Tamil and Hindi on, it works.
3. **`charger` returns sugar or jaggery**, because it sounds like சர்க்கரை / ശർക്കര.
4. **Concept linking uses substring matching**, so a "Sandal" product would be linked to "sand". It must match whole words.
5. **Short words are risky.** Two consonants carry very little information.

---

## 4. Public API for v0.1

Keep it this small:

```ts
import { createSearch } from 'searchwala'
import { grocery } from 'searchwala/packs/grocery'
import { construction } from 'searchwala/packs/construction'

const search = createSearch(products, {
  keys: ['name'], // fields to search; dot paths allowed
  languages: ['ta', 'hi', 'mr'], // only what your customers speak
  packs: [grocery, construction], // optional
})

search('vengaayam', { limit: 10 })
// [{ item, score: 0.98, via: 'meaning', matched: 'வெங்காயம்' }]
```

- `createSearch` returns a function. If products change, call it again.
- `via` is `'text' | 'meaning' | 'sound'`. `matched` is the word that caused the match, which makes wrong results easy to debug.
- Results are typed: `item` keeps the type of the products passed in.
- `keys` also accepts fields holding an array of strings, such as `tags`.
- Empty or symbol-only queries return `[]`. Never throw because of what a customer typed.
- Bad **options** (unknown language, empty `keys`) throw a clear error that says how to fix it.
- Packs are separate imports, so an app ships only what it uses.

**Language codes:** `ta hi mr te kn ml bn gu pa or`. The sound engine reads all ten. Packs cover whatever has been filled in and checked.

Hindi and Marathi share a script, so **packs are keyed by language, never guessed from the script**. `kanda` (कांदा) is Marathi and needs `'mr'`.

### Pack format

```ts
type Pack = { name: string; concepts: Concept[] }
type Concept = {
  id: string // 'onion'
  en: string[] // ['onion'], linked to products as whole words
  not?: string[] // ['nail polish'] for the concept "nail"
} & Partial<Record<LanguageCode, string[]>> // native script, usually one word each
```

### Not in v0.1

Database adapters, Fuse.js/MiniSearch plugins, React hooks, a CLI, Urdu, AI models, voice.

---

## 5. Tools

- TypeScript in strict mode, tested with Vitest
- Build with tsdown to ESM, CommonJS and type files
- Biome for linting and formatting
- `publint`, `@arethetypeswrong/cli` and `size-limit` to check the package
- npm as the package manager
- Develop on Node 24. The library itself must also run in browsers and React Native, so **no Node-only APIs in `src/`**.

Use current stable versions and commit the lockfile. If TypeScript's newest major version doesn't work with the build tool's type output, use the newest version that does and tell me.

```
src/
  index.ts            public exports only
  search.ts           createSearch, ranking
  tokenize.ts         split queries and product text
  sound/              indic.ts, latin.ts, distance.ts
  packs/              grocery.ts, construction.ts
test/
bench/                accuracy, speed, comparison
demo/                 static demo page
prototype/            starting point, not published
```

Publish only `dist`, `README.md` and `LICENSE`, using the `files` field.

---

## 6. Phases

### Phase 0: Setup

- [ ] Run `node prototype/bench.mjs` and confirm it matches the baseline in section 3
- [ ] `package.json` at version `0.1.0`, with `exports` for the root and each pack, `sideEffects: false`, and `repository` set to the GitHub repo
- [ ] TypeScript, Vitest, Biome, tsdown, `.gitignore`, MIT `LICENSE` in my GitHub name
- [ ] Scripts: `build`, `test`, `lint`, `typecheck`, `bench`, and `check` (runs everything needed before a release)
- [ ] GitHub Actions: run `check` on every push and pull request, on Node 22 and 24

**Done when:** `npm run check` passes locally and on GitHub.

### Phase 1: Sound engine

- [ ] Port `sound.mjs` into `src/sound/` with clear names and types
- [ ] Give each script exception its own small rule and test: Tamil ற்ற, Bengali and Gurmukhi letters that differ, Malayalam chillu letters, nukta letters
- [ ] Normalise input first, so composed and decomposed forms of a letter give the same result
- [ ] Tests: words from all nine scripts, English spelling variants, empty strings, emoji, digits, mixed scripts, very long input
- [ ] A test that the port matches the prototype for every word in `prototype/*.json`. If a difference is deliberate, list it with the reason.

**Done when:** all tests pass and I have looked over a printed list of about 30 Tamil words with their sounds.

### Phase 2A: Search

- [ ] `tokenize.ts`: split on spaces and punctuation; keep Indian vowel signs attached to their letter; separate numbers from units (`12mm` → `12`, `mm`)
- [ ] `createSearch` with the text, meaning and sound layers
- [ ] Whole-word concept linking with simple plurals, plus the `not` list (fixes bug 4)
- [ ] Products named in an Indian script also link to concepts, so `onion` finds a product called வெங்காயம்
- [ ] Queries with several words: `red brick`, `pachai milagai`, `vengayam 1 kg`, `12mm kambi`. Score each word, and also try neighbouring words joined together, because people write `kothamalli` and `kothu malli`. Products matching more of the words rank higher.
- [ ] Sizes and numbers only adjust the ranking. `1 kg` alone must not match every product.
- [ ] Move the 29 prototype concepts into the grocery and construction packs

**Done when:** accuracy on both query files is at least the baseline, measured with the new search.

### Phase 2B: Packs

- [ ] **Grocery pack:** grow to about 100 concepts, including betel leaf
- [ ] Spoken forms go in the packs, not the sound engine: சக்கரை for sugar, வெத்தலை for betel leaf
- [ ] **Construction pack:** about 60 concepts, such as sand, M-sand, P-sand, brick, cement, steel rod, gravel, tile, paint, pipe, wire, plywood, nail
- [ ] For construction words, my Hugging Face dataset `tejes49/construction-orders-tanglish` is a source. Ask me for the file. Use it only to find vocabulary and don't copy order messages into the package.
- [ ] Pack tests: no duplicate ids, every word is in the right script for its language, and no two concepts in a pack share a word unless it is listed as a known clash

**Pack honesty:** I can check the Tamil. Create `packs/REVIEW.md` listing every word per language as "checked" or "not checked by a native speaker". If you aren't sure of a word, leave it out. A missing word is better than a wrong one.

**Done when:** accuracy on both query files is at least the baseline, and I have reviewed the Tamil words.

### Phase 3: Accuracy

The most important phase. Tune only on `queries-dev.json`.

- [ ] First add dev cases for the known bugs, plus at least 60 more unrelated words and 30 more English queries
- [ ] Add a **fine detail score** as a tie-breaker: t/d, k/g, p/b, long/short vowels, ன/ண/ஞ. It should be a small penalty, because Tamil speakers mix these up when typing in English letters.
- [ ] Be stricter with short words
- [ ] When the query is an exact English word in the catalogue, text matches always come first
- [ ] Put all costs and thresholds in one file, each with a comment saying why it has that value
- [ ] `npm run bench` prints dev, blind and unrelated scores, by language. For the blind set, print **scores only**, not the misses, so nobody tunes on it.

The blind set's misses were seen once while making the prototype, so describe it as "not used for tuning", not as "never seen".

**Targets, all 8 pack languages on:**

| Test                                          | Target       |
| --------------------------------------------- | ------------ |
| Original 108 dev queries, right product first | at least 103 |
| Blind queries, right product first            | at least 99  |
| Unrelated words returning nothing             | at least 95% |
| English queries, right product first          | 100%         |
| `reti` and `manal`                            | M-Sand first |

`charger` may be impossible to fix by sound alone. If so, document it as a known limit. Don't add a special case for it.

**Done when:** targets are met, and the dev and unrelated targets run as tests, so later changes can't make things worse.

### Phase 4: Speed and packaging

- [ ] `bench/speed.ts` with 100, 1,000 and 5,000 generated products
- [ ] Compare the query with each **unique word** once, not with every product
- [ ] Skip words that can't possibly match, based on length and consonants, before the full comparison. Add a test that results are identical with and without this shortcut.
- [ ] Target: under 10 ms per search at 5,000 products on a normal laptop
- [ ] Target: core under 6 KB gzipped, checked by `size-limit`
- [ ] Run `publint` and `attw`
- [ ] Install the output of `npm pack` in a temporary project and test it from ESM, CommonJS, TypeScript and a Vite browser build

**Done when:** `npm run check` covers all of this and passes.

### Phase 5: README and demo

- [ ] README opening: one sentence, the results table (query, Fuse.js, searchwala), install, and a 6-line example
- [ ] Then: options, packs, making your own pack, supported languages with their review status, accuracy and how it was measured, known limits
- [ ] `bench/compare.ts` produces the comparison with Fuse.js and MiniSearch. Be fair: say they are good libraries that were never designed for this.
- [ ] Demo page in `demo/`, deployed to GitHub Pages: a search box, a sample catalogue, language switches, and a small label showing why each result matched. It must work well on a phone.
- [ ] `CONTRIBUTING.md` with a simple "add your language" guide and a matching issue template
- [ ] Credits: IFCT 2017 names come from the MIT-licensed `@ifct2017/descriptions` package

**Done when:** the demo is live and every number in the README matches the script output.

### Phase 6: Publish 0.1.0

You prepare, I publish.

- [ ] `CHANGELOG.md`, clean `npm run check`, and `npm pack --dry-run` with the file list shown to me
- [ ] Check that the name `searchwala` is still free
- [ ] Give me these steps and wait:
  1. Turn on two-factor authentication on npmjs.com
  2. `npm login`
  3. `npm publish --access public`
- [ ] After I confirm, install it from npm in an empty folder and test it
- [ ] Tag `v0.1.0`, push the tag and create the GitHub release
- [ ] Add `.github/workflows/publish.yml` for later versions using npm **trusted publishing** (no tokens stored). It needs `id-token: write` and npm 11.5.1 or newer. The package must already exist on npm, so the first release is manual. Walk me through the settings page and check the current npm docs first.

### Phase 7: Use it in BuildKart

- [ ] BuildKart's backend is Spring Boot, so searchwala runs in the browser.
      Add or reuse an endpoint that returns only public product fields as JSON,
      and use searchwala in the frontend's search box. Prices are always
      re-checked by the backend when an order is placed.
- [ ] Log searches with zero results: the query text only, no customer details
- [ ] Use that list to improve the construction pack

This gives the best data for 0.2.0, because it comes from real customers.

---

## 7. Later versions

- **0.2.0:** `soundKey()` for storing in Postgres or MongoDB, and packs improved from real searches
- **0.3.0:** adapters for Fuse.js and MiniSearch, more languages checked by native speakers
- **Maybe:** medicine and vegetable-market packs, Urdu script, a public benchmark

---

## 8. Start here

Say what you understood from this file in 5 lines, run the prototype benchmark, then do **Phase 0 only**.
