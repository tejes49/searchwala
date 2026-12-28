// Installs the packed package in an empty project and uses it the ways people will: ESM, CommonJS,
// TypeScript, and a Vite build for the browser. Run after a build: npm run check:install
import { execFileSync, execSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const project = mkdtempSync(join(tmpdir(), 'searchwala-test-'))
const write = (name, text) => writeFileSync(join(project, name), text)
const node = (...args) => execFileSync(process.execPath, args, { cwd: project, encoding: 'utf8' })
const bin = (path) => join(root, 'node_modules', path)

const use = `
const search = createSearch([{ id: 7, name: 'Fresh Onion 1 kg' }, { id: 8, name: 'OPC Cement' }], {
  keys: ['name'],
  languages: ['ta', 'hi'],
  packs: [grocery, construction],
})
const answer = [search('vengaayam')[0]?.item.id, search('simint')[0]?.item.id].join()
if (answer !== '7,8') throw new Error('wrong answer: ' + answer)
`
const imports = `import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'
`

try {
  const [{ filename }] = JSON.parse(
    execSync(`npm pack --json --pack-destination "${project}"`, { cwd: root, encoding: 'utf8' }),
  )
  write('package.json', '{ "name": "test-project", "private": true }')
  execSync(`npm install --no-audit --no-fund --offline "./${filename}"`, { cwd: project })

  write('esm.mjs', imports + use)
  node('esm.mjs')
  console.log('ESM         ok')

  write(
    'commonjs.cjs',
    `const { createSearch } = require('searchwala')
const { construction } = require('searchwala/packs/construction')
const { grocery } = require('searchwala/packs/grocery')
${use}`,
  )
  node('commonjs.cjs')
  console.log('CommonJS    ok')

  write(
    'types.mts',
    `${imports}${use}
const id: number | undefined = search('onion')[0]?.item.id
// @ts-expect-error results keep the type of the products
const wrong: string | undefined = search('onion')[0]?.item.id
// @ts-expect-error unknown language
createSearch([{ name: 'Onion' }], { keys: ['name'], languages: ['xx'] })
export { id, wrong }
`,
  )
  const strict = ['--noEmit', '--strict', '--target', 'es2020', '--types', '']
  for (const [module, resolution] of [
    ['nodenext', 'nodenext'],
    ['esnext', 'bundler'],
  ]) {
    const modules = ['--module', module, '--moduleResolution', resolution]
    node(bin('typescript/bin/tsc'), ...strict, ...modules, 'types.mts')
  }
  console.log('TypeScript  ok')

  write('index.html', '<script type="module" src="./browser.js"></script>')
  write('browser.js', `${imports}${use}\nglobalThis.searchwalaAnswer = answer\n`)
  const { build } = await import(pathToFileURL(bin('vite/dist/node/index.js')).href)
  await build({ root: project, logLevel: 'error', configFile: false })
  const assets = join(project, 'dist', 'assets')
  const bundle = readdirSync(assets).find((name) => name.endsWith('.js'))
  const code = readFileSync(join(assets, bundle), 'utf8')
  if (/\brequire\(|node:|process\.|Buffer\b/.test(code)) throw new Error('bundle uses Node APIs')
  // The page's code must also give the right answer when it runs.
  write('bundle.mjs', code.replace(/^.*?modulepreload.*?\}\)\(\);?/s, ''))
  node(
    '--input-type=module',
    '-e',
    `await import('./bundle.mjs'); if (globalThis.searchwalaAnswer !== '7,8') process.exit(1)`,
  )
  console.log('Vite build  ok')
} catch (error) {
  console.error(error.stdout || error.stderr || error)
  process.exitCode = 1
} finally {
  rmSync(project, { recursive: true, force: true })
}
