import { describe, expect, it } from 'vitest'
import {
  UsageError,
  buildUsageLine,
  buildBilledUsageLine,
  countsFromDisjointUsage,
  countsFromRunUsage,
  countsFromSdkUsage,
  costUsd,
  firstCounts,
  formatSourceAttempts,
  implementSourceProbes,
  johannesburgMonth,
  johannesburgTimestamp,
  probeSdkRunUsage,
  recordUsage,
  type FxTable,
  type PricingTable,
  type RunUsage,
  type TokenCounts,
  type UsageDraft,
} from './usage.ts'

const pricing: PricingTable = {
  version: '2026-12',
  models: {
    'grok-4.7': {
      inputPerMillion: 2,
      outputPerMillion: 4,
      cacheReadPerMillion: 0.5,
      cacheWritePerMillion: 1,
    },
  },
}

const fx: FxTable = {
  version: '2026-12',
  rates: {
    '2026-12': 18,
  },
}

const counts: TokenCounts = {
  inputTokens: 1_000_000,
  outputTokens: 500_000,
  cacheReadTokens: 2_000_000,
  cacheWriteTokens: 1_000_000,
}

function draft(overrides: Partial<UsageDraft> = {}): UsageDraft {
  return {
    ts: new Date('2026-12-01T10:19:00.000Z'),
    taskId: '15',
    runId: 'run-15',
    model: 'grok-4.7',
    counts,
    pricing,
    fx,
    ...overrides,
  }
}

describe('Johannesburg month', () => {
  it('keeps 23:59 in the earlier month', () => {
    expect(johannesburgMonth(new Date('2026-11-30T21:59:00.000Z'))).toBe('2026-11')
  })

  it('puts 00:00 in the next month', () => {
    expect(johannesburgMonth(new Date('2026-11-30T22:00:00.000Z'))).toBe('2026-12')
  })

  it('rejects an invalid timestamp', () => {
    expect(() => johannesburgMonth(new Date('not-a-date'))).toThrow(UsageError)
    expect(() => johannesburgTimestamp(new Date('not-a-date'))).toThrow(UsageError)
  })
})

describe('cost per token type', () => {
  const rate = pricing.models['grok-4.7']
  if (!rate) {
    throw new Error('fixture model missing')
  }

  it('prices input tokens', () => {
    expect(
      costUsd(
        { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
        rate,
      ),
    ).toBe(2)
  })

  it('prices output tokens', () => {
    expect(
      costUsd(
        { inputTokens: 0, outputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0 },
        rate,
      ),
    ).toBe(4)
  })

  it('prices cache read tokens', () => {
    expect(
      costUsd(
        { inputTokens: 0, outputTokens: 0, cacheReadTokens: 1_000_000, cacheWriteTokens: 0 },
        rate,
      ),
    ).toBe(0.5)
  })

  it('prices cache write tokens', () => {
    expect(
      costUsd(
        { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 1_000_000 },
        rate,
      ),
    ).toBe(1)
  })
})

describe('usage line', () => {
  it('stores USD and ZAR from the monthly rate', () => {
    const line = buildUsageLine(draft())

    expect(line.ts).toBe('2026-12-01T12:19:00+02:00')
    expect(line.task_id).toBe('15')
    expect(line.cost_usd).toBe(6)
    expect(line.usd_zar_rate).toBe(18)
    expect(line.cost_zar).toBe(108)
    expect(line.pricing_version).toBe('2026-12')
    expect(line.fx_version).toBe('2026-12')
    expect(line.cache_read_tokens).toBe(2_000_000)
    expect(line.cache_write_tokens).toBe(1_000_000)
  })

  it('fails the write when the monthly rate is missing', () => {
    const log: string[] = []

    expect(() =>
      recordUsage(
        log,
        draft({
          ts: new Date('2026-11-30T21:59:00.000Z'),
        }),
      ),
    ).toThrow(/Missing USD to ZAR rate for 2026-11/)
    expect(log).toEqual([])
  })

  it('fails the write for an unknown model', () => {
    const log: string[] = []

    expect(() => recordUsage(log, draft({ model: 'missing-model' }))).toThrow(
      /Unknown model: missing-model/,
    )
    expect(log).toEqual([])
  })

  it('appends one JSON line after a successful write', () => {
    const log: string[] = []
    const line = recordUsage(log, draft())

    expect(log).toEqual([JSON.stringify(line)])
  })
})

describe('usage sources', () => {
  const raw: RunUsage = {
    inputTokens: 10_000,
    outputTokens: 200,
    cacheReadTokens: 6_000,
    cacheWriteTokens: 1_000,
  }

  it('subtracts cache tokens already included in SDK run usage', () => {
    expect(countsFromRunUsage(raw)).toEqual({
      inputTokens: 3_000,
      outputTokens: 200,
      cacheReadTokens: 6_000,
      cacheWriteTokens: 1_000,
    })
  })

  it('keeps disjoint API counts unchanged', () => {
    expect(countsFromDisjointUsage(raw)).toEqual(raw)
  })

  it('treats SDK totals that sum the four fields as disjoint', () => {
    expect(
      countsFromSdkUsage({
        ...raw,
        totalTokens: 17_200,
      }),
    ).toEqual(raw)
  })

  it('subtracts cache when the SDK total is absent and input covers it', () => {
    expect(countsFromSdkUsage(raw)).toEqual({
      inputTokens: 3_000,
      outputTokens: 200,
      cacheReadTokens: 6_000,
      cacheWriteTokens: 1_000,
    })
  })

  it('keeps counts when input is smaller than cache and the total does not match', () => {
    const odd = {
      inputTokens: 4,
      outputTokens: 1,
      cacheReadTokens: 8,
      cacheWriteTokens: 4,
      totalTokens: 99,
    }
    expect(countsFromSdkUsage(odd)).toEqual({
      inputTokens: 4,
      outputTokens: 1,
      cacheReadTokens: 8,
      cacheWriteTokens: 4,
    })
  })

  it('subtracts cache when the SDK total is input plus output', () => {
    expect(
      countsFromSdkUsage({
        ...raw,
        totalTokens: 10_200,
      }),
    ).toEqual({
      inputTokens: 3_000,
      outputTokens: 200,
      cacheReadTokens: 6_000,
      cacheWriteTokens: 1_000,
    })
  })

  it('prices a local run from billed cents and the monthly rate', () => {
    const line = buildBilledUsageLine({
      ts: new Date('2026-12-01T10:19:00.000Z'),
      taskId: '15',
      runId: 'run-15',
      model: 'composer-2.5',
      counts,
      chargedCents: 250,
      fx,
    })

    expect(line.cost_usd).toBe(2.5)
    expect(line.cost_zar).toBe(45)
    expect(line.pricing_version).toBe('cursor-billed')
    expect(line.usd_zar_rate).toBe(18)
  })

  it('does not write a billed line when the monthly rate is missing', () => {
    expect(() =>
      buildBilledUsageLine({
        ts: new Date('2026-11-30T21:59:00.000Z'),
        taskId: '15',
        runId: 'run-15',
        model: 'composer-2.5',
        counts,
        chargedCents: 250,
        fx,
      }),
    ).toThrow(/Missing USD to ZAR rate for 2026-11/)
  })

  it('rejects SDK input that is smaller than the cache tokens', () => {
    expect(() =>
      countsFromRunUsage({
        inputTokens: 10,
        outputTokens: 0,
        cacheReadTokens: 8,
        cacheWriteTokens: 4,
      }),
    ).toThrow(/smaller than cache tokens/)
  })

  it('reports an absent SDK usage object', () => {
    expect(probeSdkRunUsage({ usage: null, model: null })).toEqual({
      kind: 'none',
      source: 'cursor-sdk-run-usage',
      detail: 'No run.usage or result.usage was included in this factory run.',
    })
  })

  it('uses the first source that returns counts', () => {
    const probes = implementSourceProbes({ usage: null, model: null })
    probes.splice(1, 1, {
      kind: 'counts',
      source: 'cloud-agents-api',
      counts: countsFromDisjointUsage(raw),
      model: 'grok-4.7',
    })

    expect(firstCounts(probes)?.source).toBe('cloud-agents-api')
    expect(formatSourceAttempts(probes)).toContain('returned counts for grok-4.7')
  })

  it('does not call API sources from Implement', () => {
    const probes = implementSourceProbes({ usage: raw, model: null })

    expect(firstCounts(probes)?.source).toBe('cursor-sdk-run-usage')
    expect(firstCounts(probes)?.model).toBeNull()
    expect(formatSourceAttempts(probes)).toContain('unnamed model')
    expect(probes[1]).toMatchObject({ kind: 'none', source: 'cloud-agents-api' })
    expect(probes[2]).toMatchObject({ kind: 'none', source: 'team-admin-api' })
    expect(formatSourceAttempts(probes)).toContain('Implement has no secrets')
  })

  it('lists every source when none return counts', () => {
    const probes = implementSourceProbes({ usage: null, model: null })

    expect(firstCounts(probes)).toBeNull()
    const text = formatSourceAttempts(probes)
    expect(text).toContain('1. Cursor SDK run.usage:')
    expect(text).toContain('2. Cloud Agents API')
    expect(text).toContain('3. Team Admin API')
  })
})
