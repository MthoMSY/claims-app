import { countsFromSdkUsage, type SdkTokenUsage, type TokenCounts } from './usage.ts'

export type LocalRunReport = {
  runId: string
  status: 'finished' | 'error' | 'cancelled'
  model: string | null
  counts: TokenCounts | null
  chargedCents: number | null
  billedDetail: string | null
}

type CreatedAgent = {
  send(prompt: string): Promise<{
    wait(): Promise<{
      id: string
      status: 'finished' | 'error' | 'cancelled'
      model?: { id?: string }
      usage?: SdkTokenUsage
    }>
  }>
  getUsage(): Promise<{ cost?: { chargedCents?: number } }>
  [Symbol.asyncDispose](): Promise<void>
}

export type LocalAgentClient = {
  create(options: {
    apiKey: string
    model: { id: string }
    local: { cwd: string }
  }): Promise<CreatedAgent>
}

export function describeBilledError(error: unknown, unavailable: boolean): string {
  if (unavailable) {
    return 'getUsage is not enabled for this account'
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return 'getUsage failed'
}

export async function runLocalAgent(
  sdk: LocalAgentClient,
  input: { apiKey: string; cwd: string; modelId: string; prompt: string },
  billedError?: (error: unknown) => string,
): Promise<LocalRunReport> {
  const agent = await sdk.create({
    apiKey: input.apiKey,
    model: { id: input.modelId },
    local: { cwd: input.cwd },
  })
  try {
    const run = await agent.send(input.prompt)
    const result = await run.wait()
    let chargedCents: number | null = null
    let detail: string | null = null
    try {
      const billed = await agent.getUsage()
      chargedCents = billed.cost?.chargedCents ?? null
      if (chargedCents === null) {
        detail = 'getUsage returned no cost yet'
      }
    } catch (error) {
      detail = (billedError ?? ((caught: unknown) => describeBilledError(caught, false)))(error)
    }
    return {
      runId: result.id,
      status: result.status,
      model: result.model?.id ?? null,
      counts: result.usage ? countsFromSdkUsage(result.usage) : null,
      chargedCents,
      billedDetail: detail,
    }
  } finally {
    await agent[Symbol.asyncDispose]()
  }
}
