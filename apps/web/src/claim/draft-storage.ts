import { del, get, set } from 'idb-keyval'
import type { ClaimItem } from '@claims-app/schema'
import type { ClaimListItem } from './ClaimItems.tsx'

export const DRAFT_STORAGE_KEY = 'claims-draft'

export type StoredAttachment = {
  name: string
  type: string
  lastModified: number
  bytes: ArrayBuffer
}

export type StoredDraftItem = ClaimItem & {
  attachment: StoredAttachment
}

export type StoredDraft = {
  date: string
  reference: string
  items: StoredDraftItem[]
}

export async function loadDraft(): Promise<StoredDraft | undefined> {
  return get<StoredDraft>(DRAFT_STORAGE_KEY)
}

export async function saveDraft(draft: StoredDraft): Promise<void> {
  await set(DRAFT_STORAGE_KEY, draft)
}

export async function clearDraft(): Promise<void> {
  await del(DRAFT_STORAGE_KEY)
}

export async function serializeDraftItem(item: ClaimListItem): Promise<StoredDraftItem> {
  const bytes = await item.attachment.arrayBuffer()
  return {
    id: item.id,
    date: item.date,
    description: item.description,
    costCents: item.costCents,
    vatCents: item.vatCents,
    totalCents: item.totalCents,
    attachmentName: item.attachmentName,
    ref: item.ref,
    ...(item.category === undefined ? {} : { category: item.category }),
    chargeable: item.chargeable,
    project: item.project,
    costingMonth: item.costingMonth,
    comments: item.comments,
    attachment: {
      name: item.attachment.name,
      type: item.attachment.type,
      lastModified: item.attachment.lastModified,
      bytes,
    },
  }
}

export function deserializeDraftItem(item: StoredDraftItem): ClaimListItem {
  return {
    id: item.id,
    date: item.date,
    description: item.description,
    costCents: item.costCents,
    vatCents: item.vatCents,
    totalCents: item.totalCents,
    attachmentName: item.attachmentName,
    ref: item.ref,
    ...(item.category === undefined ? {} : { category: item.category }),
    chargeable: item.chargeable,
    project: item.project,
    costingMonth: item.costingMonth,
    comments: item.comments,
    attachment: new File([item.attachment.bytes], item.attachment.name, {
      type: item.attachment.type,
      lastModified: item.attachment.lastModified,
    }),
  }
}

export async function buildStoredDraft(
  date: string,
  reference: string,
  items: ClaimListItem[],
): Promise<StoredDraft> {
  return {
    date,
    reference,
    items: await Promise.all(items.map(serializeDraftItem)),
  }
}
