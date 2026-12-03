import { claimPackageSchema, type ClaimPackagePayload } from '@claims-app/schema'

export function parseClaimJson(raw: unknown): ClaimPackagePayload {
  if (typeof raw !== 'string') {
    throw new Error('claim must be a JSON string field')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('claim must be valid JSON')
  }
  const result = claimPackageSchema.safeParse(parsed)
  if (!result.success) {
    const issue = result.error.issues[0]
    const path = issue?.path.length ? issue.path.join('.') : 'claim'
    const message = issue?.message ?? 'Invalid claim'
    throw new Error(`${path}: ${message}`)
  }
  return result.data
}
