export class UsageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UsageError'
  }
}

export type TokenCounts = {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

export type RunUsage = TokenCounts

export type ModelRate = {
  inputPerMillion: number
  outputPerMillion: number
  cacheReadPerMillion: number
  cacheWritePerMillion: number
}

export type PricingTable = {
  version: string
  models: Record<string, ModelRate>
}

export type FxTable = {
  version: string
  rates: Record<string, number>
}

export type UsageLine = {
  ts: string
  task_id: string
  run_id: string
  model: string
  input_tokens: number
  output_tokens: number
  cache_write_tokens: number
  cache_read_tokens: number
  cost_usd: number
  usd_zar_rate: number
  cost_zar: number
  pricing_version: string
  fx_version: string
}

export type SourceName =
  | 'cursor-sdk-run-usage'
  | 'cloud-agents-api'
  | 'team-admin-api'

export type SourceProbe =
  | {
      kind: 'counts'
      source: SourceName
      counts: TokenCounts
      model: string | null
    }
  | {
      kind: 'none'
      source: SourceName
      detail: string
    }

const JOHANNESBURG_OFFSET_MS = 2 * 60 * 60 * 1000

const SOURCE_LABEL: Record<SourceName, string> = {
  'cursor-sdk-run-usage': 'Cursor SDK run.usage',
  'cloud-agents-api': 'Cloud Agents API GET /v1/agents/{id}/usage',
  'team-admin-api': 'Team Admin API POST /teams/filtered-usage-events',
}

export function johannesburgMonth(instant: Date): string {
  if (Number.isNaN(instant.getTime())) {
    throw new UsageError('Invalid timestamp')
  }
  const wall = new Date(instant.getTime() + JOHANNESBURG_OFFSET_MS)
  const month = String(wall.getUTCMonth() + 1).padStart(2, '0')
  return `${wall.getUTCFullYear()}-${month}`
}

export function johannesburgTimestamp(instant: Date): string {
  if (Number.isNaN(instant.getTime())) {
    throw new UsageError('Invalid timestamp')
  }
  const wall = new Date(instant.getTime() + JOHANNESBURG_OFFSET_MS)
  return wall.toISOString().slice(0, 19) + '+02:00'
}

export function countsFromRunUsage(usage: RunUsage): TokenCounts {
  const inputTokens = usage.inputTokens - usage.cacheReadTokens - usage.cacheWriteTokens
  if (inputTokens < 0) {
    throw new UsageError('SDK run usage inputTokens are smaller than cache tokens')
  }
  return {
    inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.cacheReadTokens,
    cacheWriteTokens: usage.cacheWriteTokens,
  }
}

export function countsFromDisjointUsage(usage: RunUsage): TokenCounts {
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.cacheReadTokens,
    cacheWriteTokens: usage.cacheWriteTokens,
  }
}

export type SdkTokenUsage = RunUsage & {
  totalTokens?: number
}

export function countsFromSdkUsage(usage: SdkTokenUsage): TokenCounts {
  const cache = usage.cacheReadTokens + usage.cacheWriteTokens
  const separateTotal = usage.inputTokens + usage.outputTokens + cache
  const inclusiveTotal = usage.inputTokens + usage.outputTokens
  if (usage.totalTokens === separateTotal) {
    return countsFromDisjointUsage(usage)
  }
  if (usage.totalTokens === inclusiveTotal) {
    return countsFromRunUsage(usage)
  }
  if (usage.inputTokens >= cache) {
    return countsFromRunUsage(usage)
  }
  return countsFromDisjointUsage(usage)
}

export function buildBilledUsageLine(input: {
  ts: Date
  taskId: string
  runId: string
  model: string
  counts: TokenCounts
  chargedCents: number
  fx: FxTable
}): UsageLine {
  const month = johannesburgMonth(input.ts)
  const usdZarRate = input.fx.rates[month]
  if (usdZarRate === undefined) {
    throw new UsageError(`Missing USD to ZAR rate for ${month}`)
  }
  const cost_usd = input.chargedCents / 100
  return {
    ts: johannesburgTimestamp(input.ts),
    task_id: input.taskId,
    run_id: input.runId,
    model: input.model,
    input_tokens: input.counts.inputTokens,
    output_tokens: input.counts.outputTokens,
    cache_write_tokens: input.counts.cacheWriteTokens,
    cache_read_tokens: input.counts.cacheReadTokens,
    cost_usd,
    usd_zar_rate: usdZarRate,
    cost_zar: cost_usd * usdZarRate,
    pricing_version: 'cursor-billed',
    fx_version: input.fx.version,
  }
}

export function costUsd(counts: TokenCounts, rate: ModelRate): number {
  return (
    (counts.inputTokens * rate.inputPerMillion +
      counts.outputTokens * rate.outputPerMillion +
      counts.cacheReadTokens * rate.cacheReadPerMillion +
      counts.cacheWriteTokens * rate.cacheWritePerMillion) /
    1_000_000
  )
}

export type UsageDraft = {
  ts: Date
  taskId: string
  runId: string
  model: string
  counts: TokenCounts
  pricing: PricingTable
  fx: FxTable
}

export function buildUsageLine(draft: UsageDraft): UsageLine {
  const rate = draft.pricing.models[draft.model]
  if (!rate) {
    throw new UsageError(`Unknown model: ${draft.model}`)
  }
  const month = johannesburgMonth(draft.ts)
  const usdZarRate = draft.fx.rates[month]
  if (usdZarRate === undefined) {
    throw new UsageError(`Missing USD to ZAR rate for ${month}`)
  }
  const usd = costUsd(draft.counts, rate)
  return {
    ts: johannesburgTimestamp(draft.ts),
    task_id: draft.taskId,
    run_id: draft.runId,
    model: draft.model,
    input_tokens: draft.counts.inputTokens,
    output_tokens: draft.counts.outputTokens,
    cache_write_tokens: draft.counts.cacheWriteTokens,
    cache_read_tokens: draft.counts.cacheReadTokens,
    cost_usd: usd,
    usd_zar_rate: usdZarRate,
    cost_zar: usd * usdZarRate,
    pricing_version: draft.pricing.version,
    fx_version: draft.fx.version,
  }
}

export function recordUsage(log: string[], draft: UsageDraft): UsageLine {
  const line = buildUsageLine(draft)
  log.push(JSON.stringify(line))
  return line
}

export function probeSdkRunUsage(input: {
  usage: RunUsage | null
  model: string | null
}): SourceProbe {
  if (!input.usage) {
    return {
      kind: 'none',
      source: 'cursor-sdk-run-usage',
      detail: 'No run.usage or result.usage was included in this factory run.',
    }
  }
  return {
    kind: 'counts',
    source: 'cursor-sdk-run-usage',
    counts: countsFromRunUsage(input.usage),
    model: input.model,
  }
}

export function implementSourceProbes(input: {
  usage: RunUsage | null
  model: string | null
}): SourceProbe[] {
  return [
    probeSdkRunUsage(input),
    {
      kind: 'none',
      source: 'cloud-agents-api',
      detail:
        'Needs an API key and an agent id. Implement has no secrets, so this source was not called.',
    },
    {
      kind: 'none',
      source: 'team-admin-api',
      detail:
        'Needs a team admin key. Implement has no secrets, so this source was not called.',
    },
  ]
}

export function firstCounts(probes: SourceProbe[]): Extract<SourceProbe, { kind: 'counts' }> | null {
  for (const probe of probes) {
    if (probe.kind === 'counts') {
      return probe
    }
  }
  return null
}

export function formatSourceAttempts(probes: SourceProbe[]): string {
  return probes
    .map((probe, index) => {
      const label = SOURCE_LABEL[probe.source]
      if (probe.kind === 'counts') {
        const model = probe.model ?? 'an unnamed model'
        return `${index + 1}. ${label}: returned counts for ${model}.`
      }
      return `${index + 1}. ${label}: ${probe.detail}`
    })
    .join('\n')
}
