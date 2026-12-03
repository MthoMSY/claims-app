import { describe, expect, it } from 'vitest'
import { claimPackageSchema } from './claim-package.ts'

const valid = {
  name: 'Mtho',
  position: 'Software Engineer',
  project: 'Equal Experts Conference',
  date: '2026-11-08',
  reference: '',
  lineManager: 'Steve Riley',
  items: [
    {
      id: 'item-1',
      date: '2026-11-08',
      description: 'Taxi',
      costCents: 100,
      vatCents: 15,
      totalCents: 115,
      fileId: 'receipt',
      attachmentName: '01_receipt.pdf',
      ref: '',
      chargeable: '' as const,
      project: '',
      costingMonth: '',
      comments: '',
    },
  ],
}

describe('claimPackageSchema', () => {
  it('accepts a valid claim and rejects a bad total', () => {
    expect(claimPackageSchema.parse(valid).items[0]?.totalCents).toBe(115)
    const bad = {
      ...valid,
      items: [{ ...valid.items[0]!, totalCents: 116 }],
    }
    expect(claimPackageSchema.safeParse(bad).success).toBe(false)
  })
})
