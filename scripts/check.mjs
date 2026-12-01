import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
)
const scripts = pkg.scripts ?? {}
const steps = ['lint', 'build', 'test', 'test:e2e']

for (const step of steps) {
  if (typeof scripts[step] !== 'string') {
    console.log(`skipped: ${step}`)
    continue
  }

  const result = spawnSync('pnpm', ['run', step], { stdio: 'inherit' })
  if (result.status !== 0) {
    process.exit(result.status === null ? 1 : result.status)
  }
}
