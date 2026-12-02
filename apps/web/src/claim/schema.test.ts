import { describe, expect, it } from 'vitest'
import { claimHeaderSchema } from './schema.ts'

const filled = {
  name: 'Ada Lovelace',
  position: 'Engineer',
  project: 'Claims',
  date: '2026-12-02',
  reference: 'REF-1',
  lineManager: 'Grace Hopper',
}

describe('claim header', () => {
  it('requires name, position, project, line manager, and date', () => {
    expect(claimHeaderSchema.safeParse(filled).success).toBe(true)

    for (const field of ['name', 'position', 'project', 'lineManager', 'date'] as const) {
      const result = claimHeaderSchema.safeParse({ ...filled, [field]: '' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true)
      }
    }

    expect(claimHeaderSchema.safeParse({ ...filled, date: '02-12-2026' }).success).toBe(false)
  })

  it('allows an empty reference', () => {
    expect(claimHeaderSchema.safeParse({ ...filled, reference: '' }).success).toBe(true)
  })
})
