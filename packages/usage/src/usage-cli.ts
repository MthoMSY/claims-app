import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Agent, CursorAgentError } from '@cursor/sdk'
import { lookupLocalUsage, normalizeCliArgs, type UsageClient } from './local-usage.ts'
import { UsageError, buildBilledUsageLine, type FxTable } from './usage.ts'

function readFx(path: string): FxTable {
  return JSON.parse(readFileSync(path, 'utf8')) as FxTable
}

function sdkClient(): UsageClient {
  return {
    async list(cwd) {
      const listed = await Agent.list({ runtime: 'local', cwd })
      return listed.items.map((item) => ({
        agentId: item.agentId,
        lastModified: item.lastModified,
      }))
    },
    async read(agentId, apiKey) {
      return Agent.getUsage(agentId, { apiKey })
    },
  }
}

function main(): void {
  const { values } = parseArgs({
    args: normalizeCliArgs(process.argv.slice(2)),
    options: {
      task: { type: 'string' },
      cwd: { type: 'string', default: process.cwd() },
      fx: { type: 'string' },
    },
    strict: true,
  })
  const apiKey = process.env.CURSOR_API_KEY
  if (!apiKey) {
    process.stdout.write(`${JSON.stringify({ ok: false, detail: 'CURSOR_API_KEY is unset' })}\n`)
    return
  }
  const cwd = values.cwd ?? process.cwd()
  void lookupLocalUsage(sdkClient(), { apiKey, cwd }, (error) => {
    if (error instanceof CursorAgentError && error.code === 'feature_unavailable') {
      return 'getUsage is not enabled for this account'
    }
    if (error instanceof Error && error.message) {
      return error.message
    }
    return 'getUsage failed'
  })
    .then((report) => {
      if (!report.ok || report.chargedCents === null || !values.fx || !values.task) {
        process.stdout.write(`${JSON.stringify(report)}\n`)
        return
      }
      try {
        const line = buildBilledUsageLine({
          ts: new Date(),
          taskId: values.task,
          runId: report.agentId,
          model: 'local-sdk',
          counts: report.counts,
          chargedCents: report.chargedCents,
          fx: readFx(values.fx),
        })
        process.stdout.write(`${JSON.stringify({ ...report, line })}\n`)
      } catch (error) {
        const detail = error instanceof UsageError ? error.message : 'Could not write the usage line'
        process.stdout.write(`${JSON.stringify({ ...report, line: null, detail })}\n`)
      }
    })
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : 'The local usage lookup failed'
      process.stdout.write(`${JSON.stringify({ ok: false, detail })}\n`)
      process.exitCode = 1
    })
}

if (process.argv[1]?.endsWith('usage-cli.js') === true) {
  main()
}
