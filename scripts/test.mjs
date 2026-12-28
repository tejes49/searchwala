// Runs Vitest. VS Code on Windows can open this folder as `d:\` instead of `D:\`, which makes
// Vitest load itself twice and find no tests. Start it from the path as Windows spells it.
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)))
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs')
const args = process.argv.slice(2)
const result = spawnSync(process.execPath, [vitest, ...(args.length ? args : ['run'])], {
  cwd: root,
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
