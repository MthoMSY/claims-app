import { beforeEach, describe, expect, it, vi } from 'vitest'

const start = vi.hoisted(() => vi.fn())

vi.mock('./server.ts', () => ({
  start,
}))

describe('process entry', () => {
  beforeEach(() => {
    vi.resetModules()
    start.mockClear()
  })

  it('starts the server when the process loads', async () => {
    await import('./index.ts')
    expect(start).toHaveBeenCalledOnce()
  })
})
