import { z } from 'zod'

export const CLAIM_CATEGORIES = [
  'Travel SA',
  'Travel overseas',
  'Subsistence',
  'Accommodation',
  'Business Entertainment',
  'Stationery',
  'Telephone',
  'Other',
] as const

export type ClaimCategory = (typeof CLAIM_CATEGORIES)[number]

const ATTACHMENT_EXTENSION = /\.(pdf|jpe?g|png)$/i

export const claimHeaderSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  position: z.string().min(1, 'Position is required'),
  project: z.string().min(1, 'Project is required'),
  date: z.iso.date('Date is required'),
  reference: z.string(),
  lineManager: z.string().min(1, 'Line manager is required'),
})

export type ClaimHeader = z.infer<typeof claimHeaderSchema>

export function blankClaimHeader(date: string): ClaimHeader {
  return {
    name: '',
    position: '',
    project: '',
    date,
    reference: '',
    lineManager: '',
  }
}

export function parseMoneyToCents(value: string): number | undefined {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return undefined
  }

  const [whole, fraction = ''] = value.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) {
    return undefined
  }

  return cents
}

export function formatCents(cents: number): string {
  const negative = cents < 0
  const absolute = Math.abs(cents)
  const whole = Math.floor(absolute / 100)
  const fraction = String(absolute % 100).padStart(2, '0')
  return `${negative ? '-' : ''}${String(whole)}.${fraction}`
}

export function previewTotal(cost: string, vat: string): string {
  const costText = cost.trim()
  const vatText = vat.trim()
  if (costText === '' && vatText === '') {
    return ''
  }

  const costCents = costText === '' ? 0 : parseMoneyToCents(costText)
  const vatCents = vatText === '' ? 0 : parseMoneyToCents(vatText)
  if (costCents === undefined || vatCents === undefined) {
    return ''
  }

  return formatCents(costCents + vatCents)
}

export function allowedAttachmentName(name: string): boolean {
  return ATTACHMENT_EXTENSION.test(name)
}

const money = z.union([z.string(), z.number()])

export const claimItemSchema = z
  .object({
    id: z.string().trim().min(1),
    date: z.iso.date('Date is required'),
    description: z.string().trim().min(1, 'Description is required'),
    cost: money,
    vat: money,
    total: money,
    attachmentName: z.string().trim().min(1, 'Attachment is required'),
    ref: z.string(),
    category: z.enum(CLAIM_CATEGORIES).optional(),
    chargeable: z.union([z.literal(''), z.literal('Y'), z.literal('N')]),
    project: z.string(),
    costingMonth: z.string(),
    comments: z.string(),
  })
  .superRefine((item, ctx) => {
    const cost = readCents(item.cost)
    const vat = readCents(item.vat)
    const total = readCents(item.total)

    if (cost === undefined) {
      ctx.addIssue({ code: 'custom', message: moneyMessage(item.cost), path: ['cost'] })
    }
    if (vat === undefined) {
      ctx.addIssue({ code: 'custom', message: moneyMessage(item.vat), path: ['vat'] })
    }
    if (total === undefined) {
      ctx.addIssue({ code: 'custom', message: moneyMessage(item.total), path: ['total'] })
    }
    if (cost !== undefined && vat !== undefined && total !== undefined && total !== cost + vat) {
      ctx.addIssue({
        code: 'custom',
        message: 'Total must equal cost plus VAT',
        path: ['total'],
      })
    }
    if (item.attachmentName !== '' && !allowedAttachmentName(item.attachmentName)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Use a pdf, jpg, or png file',
        path: ['attachmentName'],
      })
    }
  })
  .transform((item) => {
    const costCents = readCents(item.cost) ?? 0
    const vatCents = readCents(item.vat) ?? 0
    const totalCents = readCents(item.total) ?? 0
    const category = item.category

    return {
      id: item.id,
      date: item.date,
      description: item.description,
      costCents,
      vatCents,
      totalCents,
      attachmentName: item.attachmentName,
      ref: item.ref,
      ...(category === undefined ? {} : { category: { name: category, amountCents: totalCents } }),
      chargeable: item.chargeable,
      project: item.project,
      costingMonth: item.costingMonth,
      comments: item.comments,
    }
  })

export type ClaimItem = z.infer<typeof claimItemSchema>

export const claimItemFormSchema = z
  .object({
    date: z.iso.date('Date is required'),
    description: z.string().trim().min(1, 'Description is required'),
    cost: moneyInput('Cost is required'),
    vat: moneyInput('VAT is required'),
    ref: z.string(),
    category: z.union([z.literal(''), z.enum(CLAIM_CATEGORIES)]),
    chargeable: z.union([z.literal(''), z.literal('Y'), z.literal('N')]),
    project: z.string(),
    costingMonth: z.string(),
    comments: z.string(),
    attachmentName: z.string(),
    attachmentBytes: z.number(),
  })
  .superRefine((values, ctx) => {
    const name = values.attachmentName.trim()
    if (name === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Attachment is required',
        path: ['attachmentName'],
      })
      return
    }
    if (!allowedAttachmentName(name)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Use a pdf, jpg, or png file',
        path: ['attachmentName'],
      })
      return
    }
    if (values.attachmentBytes <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Choose a non-empty file',
        path: ['attachmentName'],
      })
    }
  })

export type ClaimItemFormValues = z.infer<typeof claimItemFormSchema>

function moneyInput(required: string) {
  return z.string().trim().superRefine((value, ctx) => {
    if (value === '') {
      ctx.addIssue({ code: 'custom', message: required })
      return
    }
    if (parseMoneyToCents(value) === undefined) {
      ctx.addIssue({ code: 'custom', message: moneyMessage(value) })
    }
  })
}

function readCents(value: string | number): number | undefined {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) {
      return undefined
    }
    const text = value.toString()
    if (/[eE]/.test(text)) {
      return undefined
    }
    return parseMoneyToCents(text)
  }

  return parseMoneyToCents(value.trim())
}

function moneyMessage(value: string | number): string {
  if (typeof value === 'number' && value < 0) {
    return 'Amount cannot be negative'
  }
  if (typeof value === 'string' && value.trim().startsWith('-')) {
    return 'Amount cannot be negative'
  }
  if (typeof value === 'string' && value.trim() === '') {
    return 'Amount is required'
  }

  return 'Use at most two decimal places'
}
