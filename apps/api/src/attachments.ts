import type { ClaimPackagePayload } from '@claims-app/schema'
import { assertClaimAttachmentTotal, assertFileSize } from './limits.ts'
import { assertMagicBytes } from './magic-bytes.ts'

export async function readAttachmentFiles(
  form: FormData,
  claim: ClaimPackagePayload,
): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>()
  let total = 0

  for (const item of claim.items) {
    const entry = form.get(item.fileId)
    if (!(entry instanceof File)) {
      throw new Error(`Missing attachment file for ${item.fileId}`)
    }
    const bytes = new Uint8Array(await entry.arrayBuffer())
    assertFileSize(bytes, item.attachmentName)
    assertMagicBytes(bytes, item.attachmentName)
    total += bytes.byteLength
    files.set(item.fileId, bytes)
  }

  assertClaimAttachmentTotal(total)
  return files
}

/** Validate optional attachment uploads on export (size + magic) when present. */
export async function validateOptionalAttachments(form: FormData): Promise<void> {
  let total = 0
  for (const [key, value] of form.entries()) {
    if (key === 'claim' || !(value instanceof File)) {
      continue
    }
    const bytes = new Uint8Array(await value.arrayBuffer())
    assertFileSize(bytes, value.name || key)
    assertMagicBytes(bytes, value.name || key)
    total += bytes.byteLength
  }
  assertClaimAttachmentTotal(total)
}
