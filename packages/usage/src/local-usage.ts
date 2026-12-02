import { countsFromSdkUsage, type SdkTokenUsage, type TokenCounts } from './usage.ts'

export type LocalAgentSummary = {
  agentId: string
  lastModified: number
}

export type LocalUsageRead = {
  usage?: SdkTokenUsage
  cost?: { chargedCents?: number }
}

export type LocalUsageReport = {
  ok: true
  agentId: string
  counts: TokenCounts
  chargedCents: number | null
  billedDetail: string | null
} | {
  ok: false
  detail: string
}

export function normalizeCliArgs(args: string[]): string[] {
  if (args[0] === '--') {
    return args.slice(1)
  }
  return args
}

export function latestLocalAgent(agents: LocalAgentSummary[]): LocalAgentSummary | null {
  let latest: LocalAgentSummary | null = null
  for (const agent of agents) {
    if (!latest || agent.lastModified > latest.lastModified) {
      latest = agent
    }
  }
  return latest
}

export type UsageClient = {
  list(cwd: string): Promise<LocalAgentSummary[]>
  read(agentId: string, apiKey: string): Promise<LocalUsageRead>
}

export async function lookupLocalUsage(
  client: UsageClient,
  input: { apiKey: string; cwd: string },
  billedError?: (error: unknown) => string,
): Promise<LocalUsageReport> {
  const agents = await client.list(input.cwd)
  const latest = latestLocalAgent(agents)
  if (!latest) {
    return {
      ok: false,
      detail: 'No local SDK agent for this directory. This chat was not started by pnpm factory:local.',
    }
  }
  try {
    const read = await client.read(latest.agentId, input.apiKey)
    return reportLocalUsage(latest.agentId, read)
  } catch (error) {
    const detail = (billedError ?? ((caught: unknown) => {
      if (caught instanceof Error && caught.message) {
        return caught.message
      }
      return 'getUsage failed'
    }))(error)
    return { ok: false, detail }
  }
}

export function reportLocalUsage(agentId: string, read: LocalUsageRead): LocalUsageReport {
  if (!read.usage) {
    return { ok: false, detail: 'The local agent did not report token usage' }
  }
  const chargedCents = read.cost?.chargedCents ?? null
  return {
    ok: true,
    agentId,
    counts: countsFromSdkUsage(read.usage),
    chargedCents,
    billedDetail: chargedCents === null ? 'getUsage returned no cost yet' : null,
  }
}
