import { serve } from '@hono/node-server'
import type { ServerType } from '@hono/node-server'
import { app } from './app.ts'

const defaultPort = 3000

export function portFromEnv(value: string | undefined): number {
  if (value === undefined || value === '') {
    return defaultPort
  }

  return Number(value)
}

export function start(port?: number): ServerType {
  return serve({
    fetch: app.fetch,
    port: port ?? portFromEnv(process.env.PORT),
  })
}
