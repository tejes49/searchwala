import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const src = (path) => fileURLToPath(new URL(`../src/${path}`, import.meta.url))

export default defineConfig({
  // Relative links, so the page also works in a sub-folder such as github.io/searchwala.
  base: './',
  resolve: {
    alias: [
      { find: /^searchwala$/, replacement: src('index.ts') },
      { find: /^searchwala\/packs\/(\w+)$/, replacement: src('packs/$1.ts') },
    ],
  },
})
