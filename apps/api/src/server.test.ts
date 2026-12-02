import { once } from 'node:events'
import { describe, expect, it } from 'vitest'
import { portFromEnv, start } from './server.ts'

describe('portFromEnv', () => {
  it('uses 3000 when PORT is unset or empty', () => {
    expect(portFromEnv(undefined)).toBe(3000)
    expect(portFromEnv('')).toBe(3000)
  })

  it('uses the PORT value when it is set', () => {
    expect(portFromEnv('4000')).toBe(4000)
  })
})

async function expectHealth(port?: number) {
  const server = start(port)
  if (!server.listening) {
    await once(server, 'listening')
  }

  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('expected a TCP port')
  }

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/health`)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ status: 'ok' })
  } finally {
    server.close()
    await once(server, 'close')
  }
}

describe('start', () => {
  it('serves GET /health on the given port', async () => {
    await expectHealth(0)
  })

  it('uses PORT when no port argument is passed', async () => {
    const previous = process.env.PORT
    process.env.PORT = '0'
    try {
      await expectHealth()
    } finally {
      if (previous === undefined) {
        delete process.env.PORT
      } else {
        process.env.PORT = previous
      }
    }
  })
})
