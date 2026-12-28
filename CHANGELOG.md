# Changelog

Changes to searchwala, newest first. Before 1.0, a new minor version (such as 0.2.0) may change the API.

## 0.1.0 (not released yet)

First version.

- `createSearch` searches a list of products by text, by meaning and by sound. Each result says why it matched.
- The sound engine reads nine Indian scripts and Indian words typed in English letters.
- Two swapped letters in an English product name are found: `onoin` finds onion.
- Grocery pack with 121 concepts and construction pack with 70, in Tamil, Hindi, Marathi, Telugu, Kannada, Malayalam, Bengali and Gujarati. Only the Tamil words have been checked by a native speaker, all but one.
- `threshold` option for shops that want fewer wrong matches.
- Works as ESM and CommonJS, with TypeScript types and no dependencies.
