/** Per-attachment maximum (10 MiB). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024

/** Sum of all attachment bytes on one claim (25 MiB). */
export const MAX_CLAIM_ATTACHMENT_BYTES = 25 * 1024 * 1024

export function assertFileSize(bytes: Uint8Array, label: string): void {
  if (bytes.byteLength > MAX_FILE_BYTES) {
    throw new Error(`${label} exceeds the 10 MiB per-file limit`)
  }
}

export function assertClaimAttachmentTotal(totalBytes: number): void {
  if (totalBytes > MAX_CLAIM_ATTACHMENT_BYTES) {
    throw new Error('Attachments exceed the 25 MiB per-claim limit')
  }
}
