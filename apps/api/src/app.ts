import { Hono } from 'hono'
import { handleExport } from './export-route.ts'
import { handlePackage } from './package-route.ts'

export const app = new Hono()

app.get('/health', (c) => {
  return c.json({ status: 'ok' })
})

app.post('/export', async (c) => {
  try {
    return await handleExport(c)
  } catch (error) {
    return jsonError(c, error)
  }
})

app.post('/package', async (c) => {
  try {
    return await handlePackage(c)
  } catch (error) {
    return jsonError(c, error)
  }
})

function jsonError(c: { json: (body: unknown, status?: number) => Response }, error: unknown) {
  const message = error instanceof Error ? error.message : 'Request failed'
  return c.json({ error: message }, 400)
}
