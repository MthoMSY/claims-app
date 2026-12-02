import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Agent, CursorAgentError } from '@cursor/sdk'
import { runLocalAgent, type LocalAgentClient } from './local-agent.ts'
import { normalizeCliArgs } from './local-usage.ts'
import { UsageError, buildBilledUsageLine, type FxTable } from './usage.ts'

function readFx(path: string): FxTable {
  return JSON.parse(readFileSync(path, 'utf8')) as FxTable
}

function main(): void {
  const { values, positionals } = parseArgs({
    args: normalizeCliArgs(process.argv.slice(2)),
    options: {
      task: { type: 'string' },
      model: { type: 'string', default: 'composer-2.5' },
      cwd: { type: 'string', default: process.cwd() },
      fx: { type: 'string' },
    },
    allowPositionals: true,
    strict: true,
  })
  const apiKey = process.env.CURSOR_API_KEY
  if (!apiKey) {
    process.stderr.write('CURSOR_API_KEY is unset\n')
    process.exitCode = 1
    return
  }
  const task = values.task
  if (!task) {
    process.stderr.write('Pass --task <issue>\n')
    process.exitCode = 1
    return
  }
  const prompt = positionals.join(' ').trim()
  if (!prompt) {
    process.stderr.write('Pass the prompt after the options\n')
    process.exitCode = 1
    return
  }
  const model = values.model ?? 'composer-2.5'
  const cwd = values.cwd ?? process.cwd()

  void runLocalAgent(Agent as unknown as LocalAgentClient, {
    apiKey,
    cwd,
    modelId: model,
    prompt,
  }, (error) => {
    if (error instanceof CursorAgentError && error.code === 'feature_unavailable') {
      return 'getUsage is not enabled for this account'
    }
    if (error instanceof Error && error.message) {
      return error.message
    }
    return 'getUsage failed'
  })
    .then((report) => {
      process.stdout.write(
        `${JSON.stringify({
          runId: report.runId,
          status: report.status,
          model: report.model,
          counts: report.counts,
          chargedCents: report.chargedCents,
          billedDetail: report.billedDetail,
        })}\n`,
      )
      if (report.status !== 'finished' || !report.counts || !report.model) {
        process.stderr.write('The local run did not report usage\n')
        process.exitCode = 2
        return
      }
      if (report.chargedCents === null) {
        process.stderr.write(`${report.billedDetail ?? 'No billed cents'}\n`)
        process.exitCode = 2
        return
      }
      if (!values.fx) {
        process.stderr.write('Pass --fx <usage/fx.json> to write ZAR\n')
        process.exitCode = 3
        return
      }
      try {
        const line = buildBilledUsageLine({
          ts: new Date(),
          taskId: task,
          runId: report.runId,
          model: report.model,
          counts: report.counts,
          chargedCents: report.chargedCents,
          fx: readFx(values.fx),
        })
        process.stdout.write(`${JSON.stringify(line)}\n`)
      } catch (error) {
        const message = error instanceof UsageError ? error.message : 'Could not write the usage line'
        process.stderr.write(`${message}\n`)
        process.exitCode = 3
      }
    })
    .catch((error: unknown) => {
      const message = error instanceof CursorAgentError ? error.message : 'The local run did not start'
      process.stderr.write(`${message}\n`)
      process.exitCode = 1
    })
}

if (process.argv[1]?.endsWith('cursor-local.js') === true) {
  main()
}
