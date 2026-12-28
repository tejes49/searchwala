// Writes packs/REVIEW.md from the built packs. Run: npm run review
// Statuses already in the file are kept, so mark a word there and run this again at any time.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'

const FILE = new URL('../packs/REVIEW.md', import.meta.url)
const NOT_CHECKED = 'not checked by a native speaker'
const LANGUAGES = {
  ta: 'Tamil',
  hi: 'Hindi',
  mr: 'Marathi',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  bn: 'Bengali',
  gu: 'Gujarati',
  pa: 'Punjabi',
  or: 'Odia',
}

const statuses = new Map()
let section = ''
for (const line of existsSync(FILE) ? readFileSync(FILE, 'utf8').split('\n') : []) {
  if (line.startsWith('## ')) section = line
  const [, id, word, status] = line.split('|').map((cell) => cell.trim())
  if (status) statuses.set([section, id, word].join('|'), status)
}

const out = [
  '# Pack review',
  '',
  'Every word in the packs, and whether a native speaker has checked it. To review a word, change',
  'its status to `checked`. If it is wrong, fix it in `src/packs/` and run `npm run review`.',
]
for (const pack of [construction, grocery]) {
  for (const [code, language] of Object.entries(LANGUAGES)) {
    const rows = pack.concepts.flatMap((concept) =>
      (concept[code] ?? []).map((word) => [concept.id, word]),
    )
    if (rows.length === 0) continue
    const heading = `## ${pack.name}: ${language}`
    out.push('', heading, '', '| Concept | Word | Status |', '|---|---|---|')
    for (const row of rows) {
      out.push(
        `| ${row.join(' | ')} | ${statuses.get([heading, ...row].join('|')) ?? NOT_CHECKED} |`,
      )
    }
  }
}
writeFileSync(FILE, `${out.join('\n')}\n`)
