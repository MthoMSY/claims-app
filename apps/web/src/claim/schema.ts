import { z } from 'zod'

export const claimHeaderSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  position: z.string().min(1, 'Position is required'),
  project: z.string().min(1, 'Project is required'),
  date: z.iso.date('Date is required'),
  reference: z.string(),
  lineManager: z.string().min(1, 'Line manager is required'),
})

export type ClaimHeader = z.infer<typeof claimHeaderSchema>
