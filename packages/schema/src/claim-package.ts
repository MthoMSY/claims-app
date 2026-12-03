import { z } from 'zod'
import { CLAIM_CATEGORIES, allowedAttachmentName, claimHeaderSchema } from './claim.ts'

const chargeable = z.union([z.literal(''), z.literal('Y'), z.literal('N')])

/**
 * Item shape for export/package (cents + fileId). Used by the API and generator.
 * Enforces Total = Cost + VAT in cents.
 */
export const claimPackageItemSchema = z
  .object({
    id: z.string().trim().min(1),
    date: z.iso.date('Date is required'),
    description: z.string().trim().min(1, 'Description is required'),
    costCents: z.number().int().nonnegative(),
    vatCents: z.number().int().nonnegative(),
    totalCents: z.number().int().nonnegative(),
    fileId: z.string().trim().min(1),
    attachmentName: z.string().trim().min(1, 'Attachment is required'),
    ref: z.string(),
    category: z
      .object({
        name: z.enum(CLAIM_CATEGORIES),
        amountCents: z.number().int().nonnegative(),
      })
      .optional(),
    chargeable,
    project: z.string(),
    costingMonth: z.string(),
    comments: z.string(),
  })
  .superRefine((item, ctx) => {
    if (item.totalCents !== item.costCents + item.vatCents) {
      ctx.addIssue({
        code: 'custom',
        message: 'Total must equal cost plus VAT',
        path: ['totalCents'],
      })
    }
    if (!allowedAttachmentName(item.attachmentName)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Use a pdf, jpg, or png file',
        path: ['attachmentName'],
      })
    }
  })

export type ClaimPackageItemInput = z.infer<typeof claimPackageItemSchema>

export const claimPackageSchema = claimHeaderSchema.extend({
  items: z.array(claimPackageItemSchema).min(1, 'Add at least one item'),
})

export type ClaimPackagePayload = z.infer<typeof claimPackageSchema>
