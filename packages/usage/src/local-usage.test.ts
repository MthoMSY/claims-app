import { describe, expect, it } from 'vitest'
import { latestLocalAgent, lookupLocalUsage, normalizeCliArgs, reportLocalUsage } from './local-usage.ts'

const usage = {
  inputTokens: 100,
  outputTokens: 20,
  cacheReadTokens: 40,
  cacheWriteTokens: 10,
  totalTokens: 170,
}

describe('local usage lookup', () => {
  it('picks the most recently modified local agent', () => {
    expect(
      latestLocalAgent([
        { agentId: 'older', lastModified: 10 },
        { agentId: 'newer', lastModified: 30 },
        { agentId: 'middle', lastModified: 20 },
      ])?.agentId,
    ).toBe('newer')
  })

  it('drops the extra separator pnpm inserts', () => {
    expect(normalizeCliArgs(['--', '--task', '15'])).toEqual(['--task', '15'])
    expect(normalizeCliArgs(['--task', '15'])).toEqual(['--task', '15'])
  })

  it('returns nothing when no local agent exists', () => {
    expect(latestLocalAgent([])).toBeNull()
  })

  it('reports disjoint counts and billed cents', () => {
    expect(reportLocalUsage('agent-1', { usage, cost: { chargedCents: 80 } })).toEqual({
      ok: true,
      agentId: 'agent-1',
      counts: {
        inputTokens: 100,
        outputTokens: 20,
        cacheReadTokens: 40,
        cacheWriteTokens: 10,
      },
      chargedCents: 80,
      billedDetail: null,
    })
  })

  it('keeps counts when billed cents are missing', () => {
    const report = reportLocalUsage('agent-1', { usage })
    expect(report.ok).toBe(true)
    if (report.ok) {
      expect(report.chargedCents).toBeNull()
      expect(report.billedDetail).toBe('getUsage returned no cost yet')
    }
  })

  it('reads the latest local agent', async () => {
    const report = await lookupLocalUsage(
      {
        async list() {
          return [
            { agentId: 'older', lastModified: 1 },
            { agentId: 'newer', lastModified: 2 },
          ]
        },
        async read(agentId) {
          expect(agentId).toBe('newer')
          return { usage, cost: { chargedCents: 10 } }
        },
      },
      { apiKey: 'test-key', cwd: '/repo' },
    )
    expect(report.ok).toBe(true)
  })

  it('reports when no local agent exists', async () => {
    const report = await lookupLocalUsage(
      {
        async list() {
          return []
        },
        async read() {
          throw new Error('should not read')
        },
      },
      { apiKey: 'test-key', cwd: '/repo' },
    )
    expect(report).toEqual({
      ok: false,
      detail: 'No local SDK agent for this directory. This chat was not started by pnpm factory:local.',
    })
  })

  it('describes an unknown getUsage failure', async () => {
    const report = await lookupLocalUsage(
      {
        async list() {
          return [{ agentId: 'agent-1', lastModified: 1 }]
        },
        async read() {
          throw 'nope'
        },
      },
      { apiKey: 'test-key', cwd: '/repo' },
    )
    expect(report).toEqual({ ok: false, detail: 'getUsage failed' })
  })

  it('reports a getUsage failure', async () => {
    const report = await lookupLocalUsage(
      {
        async list() {
          return [{ agentId: 'agent-1', lastModified: 1 }]
        },
        async read() {
          throw new Error('feature_unavailable')
        },
      },
      { apiKey: 'test-key', cwd: '/repo' },
      () => 'getUsage is not enabled for this account',
    )
    expect(report).toEqual({ ok: false, detail: 'getUsage is not enabled for this account' })
  })

  it('fails when the agent has no usage object', () => {
    expect(reportLocalUsage('agent-1', {})).toEqual({
      ok: false,
      detail: 'The local agent did not report token usage',
    })
  })
})
