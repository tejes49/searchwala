import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'packs/grocery': 'src/packs/grocery.ts',
    'packs/construction': 'src/packs/construction.ts',
  },
  format: ['esm', 'cjs'],
  // The library must also run in browsers and React Native, not only in Node.
  platform: 'neutral',
  target: 'es2020',
  dts: true,
  fixedExtension: false,
})
