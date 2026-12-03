import type { ClaimCategory } from '@claims-app/schema'

export type ClaimPackageItem = {
  id: string
  date: string
  description: string
  costCents: number
  vatCents: number
  totalCents: number
  /** Key into the `files` map passed to `generateClaimPackage`. */
  fileId: string
  /** Original upload name; used only for the extension. */
  attachmentName: string
  ref: string
  category?: { name: ClaimCategory; amountCents: number }
  chargeable: '' | 'Y' | 'N'
  project: string
  costingMonth: string
  comments: string
}

export type ClaimPackageInput = {
  name: string
  position: string
  project: string
  date: string
  reference: string
  lineManager: string
  items: ClaimPackageItem[]
}

export type ClaimFileBytes = ReadonlyMap<string, Uint8Array>
