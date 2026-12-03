import {
  claimPackageSchema,
  type ClaimHeader,
  type ClaimPackagePayload,
} from '@claims-app/schema'
import type { ClaimListItem } from './ClaimItems.tsx'
import { claimStatus } from './status.ts'

export function toClaimPackagePayload(
  header: ClaimHeader,
  items: ClaimListItem[],
): ClaimPackagePayload {
  return {
    name: header.name,
    position: header.position,
    project: header.project,
    date: header.date,
    reference: header.reference,
    lineManager: header.lineManager,
    items: items.map((item) => ({
      id: item.id,
      date: item.date,
      description: item.description,
      costCents: item.costCents,
      vatCents: item.vatCents,
      totalCents: item.totalCents,
      fileId: item.id,
      attachmentName: item.attachmentName,
      ref: item.ref,
      ...(item.category === undefined ? {} : { category: item.category }),
      chargeable: item.chargeable,
      project: item.project,
      costingMonth: item.costingMonth,
      comments: item.comments,
    })),
  }
}

export function claimIsCompleteForExport(header: ClaimHeader, items: ClaimListItem[]): boolean {
  const messages = claimStatus({
    name: header.name,
    position: header.position,
    project: header.project,
    date: header.date,
    lineManager: header.lineManager,
    items: items.map((item) => ({
      description: item.description,
      attachmentName: item.attachmentName,
    })),
  })
  return messages.length === 1 && messages[0]!.startsWith('The claim is complete.')
}

export function claimCanExport(header: ClaimHeader, items: ClaimListItem[]): boolean {
  if (!claimIsCompleteForExport(header, items)) {
    return false
  }
  return claimPackageSchema.safeParse(toClaimPackagePayload(header, items)).success
}
