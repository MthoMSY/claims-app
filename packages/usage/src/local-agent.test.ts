import { describe, expect, it } from 'vitest'
import { describeBilledError, runLocalAgent, type LocalAgentClient } from './local-agent.ts'

function finishedUsage(totalTokens: number) {
  return {
    async send() {
      return {
        async wait() {
          return {
            id: 'local-1',
            status: 'finished' as const,
            model: { id: 'composer-2.5' },
            usage: {
              inputTokens: 100,
              outputTokens: 20,
              cacheReadTokens: 40,
              cacheWriteTokens: 10,
              totalTokens,
            },
          }
        },
      }
    },
  }
}

describe('local agent usage', () => {
  it('reads result usage and billed cents, then disposes the agent', async () => {
    let disposed = false
    const sdk: LocalAgentClient = {
      async create() {
        return {
          ...finishedUsage(170),
          async getUsage() {
            return { cost: { chargedCents: 125 } }
          },
          async [Symbol.asyncDispose]() {
            disposed = true
          },
        }
      },
    }

    const report = await runLocalAgent(sdk, {
      apiKey: 'test-key',
      cwd: '/repo',
      modelId: 'composer-2.5',
      prompt: 'hello',
    })

    expect(disposed).toBe(true)
    expect(report.runId).toBe('local-1')
    expect(report.model).toBe('composer-2.5')
    expect(report.chargedCents).toBe(125)
    expect(report.counts).toEqual({
      inputTokens: 100,
      outputTokens: 20,
      cacheReadTokens: 40,
      cacheWriteTokens: 10,
    })
    expect(report.billedDetail).toBeNull()
  })

  it('keeps token counts when billed usage is unavailable', async () => {
    const sdk: LocalAgentClient = {
      async create() {
        return {
          ...finishedUsage(120),
          async getUsage() {
            throw new Error('feature_unavailable')
          },
          async [Symbol.asyncDispose]() {
            return undefined
          },
        }
      },
    }

    const report = await runLocalAgent(
      sdk,
      { apiKey: 'test-key', cwd: '/repo', modelId: 'composer-2.5', prompt: 'hello' },
      () => 'getUsage is not enabled for this account',
    )

    expect(report.counts).toEqual({
      inputTokens: 50,
      outputTokens: 20,
      cacheReadTokens: 40,
      cacheWriteTokens: 10,
    })
    expect(report.chargedCents).toBeNull()
    expect(report.billedDetail).toBe('getUsage is not enabled for this account')
  })

  it('reports a run that returned no usage object', async () => {
    const sdk: LocalAgentClient = {
      async create() {
        return {
          async send() {
            return {
              async wait() {
                return { id: 'local-3', status: 'finished' as const }
              },
            }
          },
          async getUsage() {
            return {}
          },
          async [Symbol.asyncDispose]() {
            return undefined
          },
        }
      },
    }

    const report = await runLocalAgent(sdk, {
      apiKey: 'test-key',
      cwd: '/repo',
      modelId: 'composer-2.5',
      prompt: 'hello',
    })

    expect(report.counts).toBeNull()
    expect(report.billedDetail).toBe('getUsage returned no cost yet')
  })

  it('disposes the agent when the run fails to start', async () => {
    let disposed = false
    const sdk: LocalAgentClient = {
      async create() {
        return {
          async send() {
            throw new Error('send failed')
          },
          async getUsage() {
            return {}
          },
          async [Symbol.asyncDispose]() {
            disposed = true
          },
        }
      },
    }

    await expect(
      runLocalAgent(sdk, {
        apiKey: 'test-key',
        cwd: '/repo',
        modelId: 'composer-2.5',
        prompt: 'hello',
      }),
    ).rejects.toThrow('send failed')
    expect(disposed).toBe(true)
  })

  it('uses the default billed error when getUsage throws', async () => {
    const sdk: LocalAgentClient = {
      async create() {
        return {
          ...finishedUsage(170),
          async getUsage() {
            throw 'nope'
          },
          async [Symbol.asyncDispose]() {
            return undefined
          },
        }
      },
    }

    const report = await runLocalAgent(sdk, {
      apiKey: 'test-key',
      cwd: '/repo',
      modelId: 'composer-2.5',
      prompt: 'hello',
    })

    expect(report.billedDetail).toBe('getUsage failed')
  })

  it('describes a missing billed error', () => {
    expect(describeBilledError('nope', false)).toBe('getUsage failed')
    expect(describeBilledError(new Error(''), false)).toBe('getUsage failed')
    expect(describeBilledError(new Error('later'), false)).toBe('later')
    expect(describeBilledError(new Error('nope'), true)).toBe('getUsage is not enabled for this account')
  })
})
