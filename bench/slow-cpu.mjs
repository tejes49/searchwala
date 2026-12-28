// The speed test in a real browser with its CPU slowed down, to be closer to a phone.
// Needs Edge or Chrome. Run after a build: npm run bench:slow, or npm run bench:slow -- 6
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const slowdown = Number(process.argv[2] ?? 4)
const browserPath = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path))
if (!browserPath) throw new Error('No Edge or Chrome found. Set BROWSER_PATH.')

const FILES =
  /^\/(dist\/[\w./-]+\.js|bench\/(shop|measure)\.mjs|bench\/queries\.json|prototype\/queries-dev\.json)$/
const server = createServer((request, response) => {
  const path = request.url ?? '/'
  if (path === '/') return response.setHeader('content-type', 'text/html').end('<!doctype html>')
  if (!FILES.test(path) || path.includes('..')) return response.writeHead(404).end()
  response.setHeader(
    'content-type',
    path.endsWith('.json') ? 'application/json' : 'text/javascript',
  )
  response.end(readFileSync(new URL(`..${path}`, import.meta.url)))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

const profile = mkdtempSync(join(tmpdir(), 'searchwala-browser-'))
const browser = spawn(browserPath, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  'about:blank',
])
const closed = new Promise((resolve) => browser.once('exit', resolve))

/** Runs in the page. */
async function run(slow) {
  const { createSearch } = await import('/dist/index.js')
  const { grocery } = await import('/dist/packs/grocery.js')
  const { construction } = await import('/dist/packs/construction.js')
  const { makeShop } = await import('/bench/shop.mjs')
  const { makeQueries, measure } = await import('/bench/measure.mjs')
  const json = async (path) => (await fetch(path)).json()
  const queries = makeQueries(
    await json('/prototype/queries-dev.json'),
    await json('/bench/queries.json'),
  )
  const packs = [grocery, construction]
  const products = makeShop(
    5000,
    packs.flatMap((pack) => pack.concepts),
  )
  return [
    ['ta', 'hi', 'mr', 'te', 'kn', 'ml', 'bn', 'gu'],
    ['ta', 'hi'],
  ].map((languages) => ({
    languages: languages.length === 8 ? 'all 8' : languages.join(),
    ...measure(createSearch, products, { keys: ['name'], languages, packs }, queries, slow ? 2 : 4),
  }))
}

try {
  const debugUrl = await new Promise((resolve, reject) => {
    let text = ''
    browser.stderr.on('data', (chunk) => {
      text += chunk
      const found = text.match(/DevTools listening on (ws:\S+)/)
      if (found) resolve(found[1])
    })
    setTimeout(() => reject(new Error('The browser did not start.')), 20_000).unref()
  })
  const { host } = new URL(debugUrl)
  const target = await (
    await fetch(`http://${host}/json/new?${encodeURIComponent(`${origin}/`)}`, { method: 'PUT' })
  ).json()
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }))
  let id = 0
  const send = (method, params) =>
    new Promise((resolve, reject) => {
      const mine = ++id
      const listener = ({ data }) => {
        const message = JSON.parse(data)
        if (message.id !== mine) return
        socket.removeEventListener('message', listener)
        const problem = message.error ?? message.result.exceptionDetails
        if (problem) reject(new Error(JSON.stringify(problem)))
        else resolve(message.result)
      }
      socket.addEventListener('message', listener)
      socket.send(JSON.stringify({ id: mine, method, params }))
    })

  // The code needs the page's address, so wait until the page is there.
  for (let tries = 0; ; tries++) {
    const expression = `location.origin === '${origin}' && document.readyState === 'complete'`
    const { result } = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (result.value) break
    if (tries > 100) throw new Error('The test page did not load.')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  console.log('5,000 products in a browser')
  console.log('CPU       languages  median ms  slowest 5% ms  index ms')
  for (const rate of [1, slowdown]) {
    await send('Emulation.setCPUThrottlingRate', { rate })
    const { result } = await send('Runtime.evaluate', {
      expression: `(${run})(${rate > 1})`,
      awaitPromise: true,
      returnByValue: true,
    })
    for (const { languages, median, slow, build } of result.value) {
      const label = rate === 1 ? 'normal' : `${rate}x slower`
      console.log(
        `${label.padEnd(9)} ${languages.padEnd(10)} ${median.toFixed(1).padEnd(10)} ${slow.toFixed(1).padEnd(14)} ${build.toFixed(0)}`,
      )
    }
  }
  await send('Browser.close').catch(() => {})
} finally {
  browser.kill()
  await closed
  server.closeAllConnections()
  server.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
