import { describe, expect, it } from 'vitest'
import { app } from './app.ts'

describe('GET /health', () => {
  it('returns ok', async () => {
    const response = await app.request('/health')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    await expect(response.json()).resolves.toEqual({ status: 'ok' })
  })

  it('does not treat other paths as healthy', async () => {
    const response = await app.request('/')

    expect(response.status).toBe(404)
  })
})
