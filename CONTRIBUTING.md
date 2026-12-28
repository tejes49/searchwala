# Contributing

Thank you for helping. The most useful thing you can do is check the words of a language you speak. You don't need to write code for that.

## Check a language

1. Open [packs/REVIEW.md](packs/REVIEW.md) and find your language. There is one list for groceries and one for construction.
2. Read each word. Ask yourself: would a customer or a shopkeeper say this?
3. [Open an issue](https://github.com/tejes49/searchwala/issues/new?template=language.yml) and tell us which words are wrong, what people say instead, and which words are right.

You can check ten words or all of them. Both help.

## Add words or a new language

1. Open `src/packs/grocery.ts` or `src/packs/construction.ts`.
2. Add the word to its concept, under the language code:

   ```ts
   { id: 'onion', en: ['onion'], ta: ['வெங்காயம்'], pa: ['ਪਿਆਜ਼'] },
   ```

3. Run `npm run review` to add the word to `packs/REVIEW.md`. If you are a native speaker, change its status there to `checked`.
4. Run `npm run check` and open a pull request.

Codes: `ta` Tamil, `hi` Hindi, `mr` Marathi, `te` Telugu, `kn` Kannada, `ml` Malayalam, `bn` Bengali, `gu` Gujarati, `pa` Punjabi, `or` Odia.

### Rules for words

- **Use the language's own script**, not English letters.
- **One word is usually enough.** `vengayam` and `vengaayam` already match வெங்காயம். Add a second word only when people say it differently, such as சர்க்கரை and சக்கரை.
- **Leave out a word you aren't sure of.** A missing word is better than a wrong one.
- **Use the word people say in a shop**, not the dictionary word nobody uses.
- For a new Tamil word, also add how people type it to `test/tamil-spellings.json`.

## Change the code

You need Node 24.

```sh
npm install
npm test          # quick tests
npm run bench     # accuracy
npm run demo      # the demo page
npm run check     # everything, as GitHub runs it
```

- Costs and cut-offs are all in `src/tuning.ts`. Say in your pull request how the `npm run bench` scores changed.
- Don't tune on `prototype/queries-blind.json`. It only tells us something if nobody does.
- The library has no runtime dependencies, and we want to keep it that way.
