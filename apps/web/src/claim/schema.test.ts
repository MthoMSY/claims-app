import { describe, expect, it } from 'vitest'
import { claimHeaderSchema, claimItemSchema } from './schema.ts'

const filled = {
  name: 'Ada Lovelace',
  position: 'Engineer',
  project: 'Claims',
  date: '2026-12-02',
  reference: 'REF-1',
  lineManager: 'Grace Hopper',
}

const item = {
  id: 'item-1',
  date: '2026-11-08',
  description: 'Taxi',
  cost: '169.40',
  vat: '25.00',
  total: '194.40',
  attachmentName: 'slip.pdf',
  ref: '',
  chargeable: '' as const,
  project: '',
  costingMonth: '',
  comments: 'Claims',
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

describe('claim item', () => {
  it('rejects a total that is not cost plus VAT to the cent', () => {
    const result = claimItemSchema.safeParse({ ...item, total: '169.40' })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === 'total')).toBe(true)
    }
  })

  it('accepts cost plus VAT to the cent', () => {
    const result = claimItemSchema.safeParse(item)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.costCents).toBe(16940)
      expect(result.data.vatCents).toBe(2500)
      expect(result.data.totalCents).toBe(19440)
    }

    expect(
      claimItemSchema.safeParse({ ...item, cost: 169.4, vat: 25, total: 194.4 }).success,
    ).toBe(true)
  })

  it('accepts VAT of zero', () => {
    const result = claimItemSchema.safeParse({ ...item, vat: '0.00', total: '169.40' })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.vatCents).toBe(0)
      expect(result.data.totalCents).toBe(16940)
    }
  })

  it('rejects an attachment whose extension is not pdf, jpg, or png', () => {
    expect(claimItemSchema.safeParse({ ...item, attachmentName: 'notes.txt' }).success).toBe(false)
    expect(claimItemSchema.safeParse({ ...item, attachmentName: 'notes.exe' }).success).toBe(false)
    expect(claimItemSchema.safeParse({ ...item, attachmentName: 'slip.pdf' }).success).toBe(true)
    expect(claimItemSchema.safeParse({ ...item, attachmentName: 'slip.JPG' }).success).toBe(true)
    expect(claimItemSchema.safeParse({ ...item, attachmentName: 'slip.jpeg' }).success).toBe(true)
    expect(claimItemSchema.safeParse({ ...item, attachmentName: 'slip.PNG' }).success).toBe(true)
  })

  it('rejects a negative amount', () => {
    expect(claimItemSchema.safeParse({ ...item, cost: '-1.00', total: '24.00' }).success).toBe(false)
  })

  it('rejects more than two decimal places', () => {
    expect(claimItemSchema.safeParse({ ...item, cost: '1.234', total: '26.234' }).success).toBe(false)
  })

  it('stores the item total when a category is chosen', () => {
    const result = claimItemSchema.safeParse({ ...item, category: 'Travel SA' })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.category).toEqual({ name: 'Travel SA', amountCents: 19440 })
    }
  })

  it('stores no category when it is blank', () => {
    const result = claimItemSchema.safeParse(item)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.category).toBeUndefined()
    }
  })
})
